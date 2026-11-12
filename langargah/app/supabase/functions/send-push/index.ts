import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { importPKCS8, SignJWT } from "npm:jose@5.9.6";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

// ---------- Firebase Cloud Messaging (native Android app) ----------
type SA = { project_id: string; client_email: string; private_key: string };
let fcmCache: { token: string; exp: number } | null = null;
function serviceAccount(): SA | null {
  const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SA;
  } catch {
    console.error("FCM_SERVICE_ACCOUNT is not valid JSON");
    return null;
  }
}
async function fcmAccessToken(sa: SA): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (fcmCache && fcmCache.exp > now + 60) return fcmCache.token;
  const key = await importPKCS8(sa.private_key, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email).setSubject(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now).setExpirationTime(now + 3600)
    .sign(key);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("fcm oauth failed: " + JSON.stringify(j));
  fcmCache = { token: j.access_token, exp: now + (j.expires_in ?? 3600) };
  return fcmCache.token;
}
/** Returns "ok", "gone" (token no longer valid) or "error". */
async function sendFcm(sa: SA, token: string, title: string, body: string, tag: string): Promise<"ok" | "gone" | "error"> {
  const access = await fcmAccessToken(sa);
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        token,
        notification: { title, body },
        data: { conversation_id: tag },
        android: { priority: "HIGH", notification: { tag, sound: "default" } },
      },
    }),
  });
  if (r.ok) return "ok";
  const t = await r.text();
  if (r.status === 404 || t.includes("UNREGISTERED")) return "gone";
  console.error("fcm send failed", r.status, t);
  return "error";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "unauthorized" }, 401);

    const { conversation_id } = await req.json();
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: conv } = await admin.from("conversations").select("id,trader_id,owner_id").eq("id", conversation_id).maybeSingle();
    if (!conv) return json({ error: "forbidden" }, 403);
    // warehouse staff act for their vessel owner (2.8.1); system lines they cause are sent as the owner
    let actor = user.id;
    if (conv.trader_id !== user.id && conv.owner_id !== user.id) {
      const { data: staff, error: staffErr } = await admin.from("owner_staff").select("owner_id")
        .eq("user_id", user.id).eq("active", true).maybeSingle();
      if (staffErr || !staff || staff.owner_id !== conv.owner_id) return json({ error: "forbidden" }, 403);
      actor = conv.owner_id;
    }
    const to = conv.trader_id === actor ? conv.owner_id : conv.trader_id;

    const { data: msg } = await admin.from("messages").select("body").eq("conversation_id", conv.id)
      .eq("sender_id", actor).order("id", { ascending: false }).limit(1).maybeSingle();
    const { data: me } = await admin.from("profiles").select("full_name,vessel_name,role").eq("id", actor).maybeSingle();
    const title = (me?.role === "owner" ? me.vessel_name || me.full_name : me?.full_name) || "لنگرگاه";
    const text = (msg?.body ?? "").slice(0, 120);

    const { data: subs } = await admin.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", to);
    const all = (subs ?? []) as { id: string; endpoint: string; p256dh: string; auth: string }[];
    const fcm = all.filter((s) => s.endpoint.startsWith("fcm:"));
    const web = all.filter((s) => !s.endpoint.startsWith("fcm:"));
    let sent = 0;

    // native app devices
    const sa = fcm.length ? serviceAccount() : null;
    if (fcm.length && !sa) console.error("FCM_SERVICE_ACCOUNT secret is missing");
    if (sa) {
      await Promise.all(fcm.map(async (s) => {
        try {
          const r = await sendFcm(sa, s.endpoint.slice(4), title, text, String(conv.id));
          if (r === "ok") sent++;
          else if (r === "gone") await admin.from("push_subscriptions").delete().eq("id", s.id);
        } catch (e) {
          console.error("fcm error", (e as Error).message);
        }
      }));
    }

    // browsers / installed web app
    if (web.length) {
      const { data: sec } = await admin.from("app_secrets").select("key,value").in("key", ["vapid_public", "vapid_private", "vapid_subject"]);
      const v = Object.fromEntries((sec ?? []).map((r: { key: string; value: string }) => [r.key, r.value]));
      if (v.vapid_public && v.vapid_private) {
        webpush.setVapidDetails(v.vapid_subject ?? "mailto:admin@example.com", v.vapid_public, v.vapid_private);
        const payload = JSON.stringify({ title, body: text, url: "/", tag: conv.id });
        await Promise.all(web.map(async (sub) => {
          try {
            await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload);
            sent++;
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode;
            if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", sub.id);
            else console.error("push failed", code, (e as Error).message);
          }
        }));
      } else console.error("web push not configured");
    }
    return json({ ok: true, sent });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
