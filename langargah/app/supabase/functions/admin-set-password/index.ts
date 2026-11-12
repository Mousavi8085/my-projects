// Admin (or a vessel owner, for their own staff): give a user a new temporary password (for users who can't receive the reset email).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

// no look-alike characters (0/O, 1/l/I)
const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
function tempPassword(len = 8) {
  const a = new Uint32Array(len);
  crypto.getRandomValues(a);
  return Array.from(a, (n) => ALPHA[n % ALPHA.length]).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ ok: false, error: "unauthorized" }, 401);
    const body = await req.json();
    const uuid = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    let user_id: string;
    if (uuid(body.staff_id)) {
      // a vessel owner resetting one of their own warehouse staff (2.8.3)
      const { data: staff, error: staffErr } = await admin.from("owner_staff").select("user_id")
        .eq("id", body.staff_id).eq("owner_id", user.id).maybeSingle();
      if (staffErr || !staff) return json({ ok: false, error: "forbidden" }, 403);
      user_id = staff.user_id;
    } else if (uuid(body.user_id)) {
      const { data: isAdmin, error: admErr } = await userClient.rpc("is_admin");
      if (admErr || isAdmin !== true) return json({ ok: false, error: "forbidden" }, 403);
      user_id = body.user_id;
    } else return json({ ok: false, error: "bad_user" }, 400);
    if (user_id === user.id) return json({ ok: false, error: "self" }, 400);
    const { data: target } = await admin.from("profiles").select("is_admin").eq("id", user_id).maybeSingle();
    if (target?.is_admin) return json({ ok: false, error: "admin_target" }, 403);

    const password = tempPassword();
    const { data: upd, error } = await admin.auth.admin.updateUserById(user_id, { password });
    if (error) return json({ ok: false, error: error.message }, 500);
    console.log("temp password set", { by: user.id, for: user_id });
    return json({ ok: true, password, email: upd.user?.email ?? null });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: (e as Error).message }, 500);
  }
});
