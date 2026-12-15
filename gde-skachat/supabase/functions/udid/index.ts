import { createClient } from 'npm:@supabase/supabase-js@2';

// UDID capture through an iOS "Profile Service" profile.
//  POST {action:'start'}          -> {token, url}  (url opens in Safari and downloads the profile)
//  GET  /udid/p/<token>           -> .mobileconfig asking iOS for UDID, PRODUCT, VERSION, SERIAL, DEVICE_NAME
//  POST /udid/c/<token>           -> iOS posts the signed device attributes here; we save and redirect back to the site
//  POST {action:'status', token}  -> registration status for the catalog page
const SITE = 'https://gde-skachat-mousavi8085.msk1.amvera.tech/';
const BASE = Deno.env.get('SUPABASE_URL') + '/functions/v1/udid';
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(Deno.env.get('SUPABASE_URL')!, SRK, { auth: { persistSession: false } });
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const xmlEsc = (s: string) => s.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]!));
function randToken(n: number) {
  const raw = crypto.getRandomValues(new Uint8Array(n));
  return btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function profile(token: string) {
  const uuid = crypto.randomUUID().toUpperCase();
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <dict>
    <key>URL</key><string>${xmlEsc(BASE + '/c/' + token)}</string>
    <key>DeviceAttributes</key>
    <array><string>UDID</string><string>PRODUCT</string><string>VERSION</string><string>SERIAL</string><string>DEVICE_NAME</string></array>
  </dict>
  <key>PayloadOrganization</key><string>Где скачать</string>
  <key>PayloadDisplayName</key><string>Регистрация iPhone</string>
  <key>PayloadDescription</key><string>Профиль только передаёт идентификатор устройства (UDID), чтобы зарегистрировать iPhone для установки приложений. Он ничего не устанавливает и удаляется сам.</string>
  <key>PayloadVersion</key><integer>1</integer>
  <key>PayloadUUID</key><string>${uuid}</string>
  <key>PayloadIdentifier</key><string>tech.amvera.gdeskachat.udid</string>
  <key>PayloadType</key><string>Profile Service</string>
</dict>
</plist>`;
}
function pick(xml: string, key: string) {
  const m = xml.match(new RegExp('<key>' + key + '</key>\\s*<string>([^<]*)</string>'));
  return m ? m[1].trim() : null;
}
function devClass(product: string | null) {
  if (!product) return 'OTHER';
  if (/^iPhone|^iPod/i.test(product)) return 'IPHONE';
  if (/^iPad/i.test(product)) return 'IPAD';
  return 'OTHER';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const path = new URL(req.url).pathname.replace(/^.*\/udid/, '');
  let m = path.match(/^\/p\/([A-Za-z0-9_-]{10,64})/);
  if (m && req.method === 'GET') {
    const { data: s } = await db.from('udid_sessions').select('token,expires_at').eq('token', m[1]).maybeSingle();
    if (!s || new Date(s.expires_at).getTime() < Date.now()) return Response.redirect(SITE + '?udid=expired', 302);
    return new Response(profile(m[1]), { headers: { 'Content-Type': 'application/x-apple-aspen-config', 'Content-Disposition': 'attachment; filename="register-iphone.mobileconfig"', 'Cache-Control': 'no-store' } });
  }
  m = path.match(/^\/c\/([A-Za-z0-9_-]{10,64})/);
  if (m && req.method === 'POST') {
    const token = m[1];
    const raw = new Uint8Array(await req.arrayBuffer());
    let txt = ''; for (let i = 0; i < raw.length; i++) txt += String.fromCharCode(raw[i]);
    const a = txt.indexOf('<?xml'), b = txt.indexOf('</plist>');
    const xml = a >= 0 && b > a ? new TextDecoder().decode(raw.slice(a, b + 8)) : '';
    const udid = pick(xml, 'UDID');
    const { data: s } = await db.from('udid_sessions').select('*').eq('token', token).maybeSingle();
    if (!s || !udid || !/^[0-9A-Fa-f-]{24,40}$/.test(udid)) return Response.redirect(SITE + '?udid=error', 301);
    const product = pick(xml, 'PRODUCT');
    const row: Record<string, unknown> = { udid: udid.toLowerCase().includes('-') ? udid.toUpperCase() : udid.toLowerCase(), product, ios_version: pick(xml, 'VERSION'), serial: pick(xml, 'SERIAL'), device_name: pick(xml, 'DEVICE_NAME'), device_class: devClass(product) };
    const { data: old } = await db.from('devices').select('id,user_id').eq('udid', row.udid as string).maybeSingle();
    let id = old?.id;
    if (old) {
      if (!old.user_id && s.user_id) row.user_id = s.user_id;
      await db.from('devices').update(row).eq('id', old.id);
    } else {
      if (s.user_id) row.user_id = s.user_id;
      const { data: ins } = await db.from('devices').insert(row).select('id').single();
      id = ins?.id;
    }
    await db.from('udid_sessions').update({ device_id: id }).eq('token', token);
    if (id) {
      const job = fetch(Deno.env.get('SUPABASE_URL') + '/functions/v1/asc', { method: 'POST', headers: { Authorization: 'Bearer ' + SRK, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'register', device_id: id }) }).catch(() => {});
      // @ts-ignore EdgeRuntime is provided by Supabase
      if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(job); else await job;
    }
    return Response.redirect(SITE + '?udid=' + token, 301);
  }

  if (req.method !== 'POST') return json({ error: 'not_found' }, 404);
  let body: any; try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  if (body.action === 'start') {
    let uid: string | null = null;
    const bearer = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (bearer && bearer.split('.').length === 3) { const { data: u } = await db.auth.getUser(bearer); uid = u?.user?.id || null; }
    await db.from('udid_sessions').delete().lt('expires_at', new Date(Date.now() - 86400e3).toISOString());
    const token = randToken(18);
    const { error } = await db.from('udid_sessions').insert({ token, user_id: uid });
    if (error) return json({ error: 'failed' }, 500);
    return json({ token, url: BASE + '/p/' + token });
  }
  if (body.action === 'status') {
    const token = String(body.token || '').slice(0, 64);
    const { data: s } = await db.from('udid_sessions').select('device_id').eq('token', token).maybeSingle();
    if (!s) return json({ status: 'unknown' });
    if (!s.device_id) return json({ status: 'waiting' });
    const { data: d } = await db.from('devices').select('status,product,device_name,device_class,registered_at,udid').eq('id', s.device_id).maybeSingle();
    if (!d) return json({ status: 'unknown' });
    return json({ status: d.status, product: d.product, name: d.device_name, cls: d.device_class, tail: d.udid.slice(-6), registered_at: d.registered_at });
  }
  return json({ error: 'bad_action' }, 400);
});
