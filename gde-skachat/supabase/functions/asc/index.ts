import { createClient } from 'npm:@supabase/supabase-js@2';

// App Store Connect: pool of Apple developer accounts + automatic device (UDID) registration.
// Admin actions (Bearer = admin user's JWT): add, sync, retry.
// Internal action (Bearer = service role key): register {device_id}.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const ASC = 'https://api.appstoreconnect.apple.com/v1';
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(Deno.env.get('SUPABASE_URL')!, SRK, { auth: { persistSession: false } });

const b64u = (b: Uint8Array | string) => {
  const s = typeof b === 'string' ? b : String.fromCharCode(...b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
function pemToDer(p8: string) {
  const body = p8.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const bin = atob(body); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const keyCache = new Map<string, CryptoKey>();
async function ascToken(acc: { id: string; issuer_id: string; key_id: string }, p8?: string) {
  let key = keyCache.get(acc.id + acc.key_id);
  if (!key) {
    if (!p8) { const { data } = await db.rpc('dev_key_get', { p_account: acc.id }); p8 = data as string; }
    if (!p8) throw new AscError(0, 'NO_KEY', 'Ключ не найден');
    key = await crypto.subtle.importKey('pkcs8', pemToDer(p8), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    keyCache.set(acc.id + acc.key_id, key);
  }
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'ES256', kid: acc.key_id, typ: 'JWT' }));
  const pay = b64u(JSON.stringify({ iss: acc.issuer_id, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(head + '.' + pay)));
  return head + '.' + pay + '.' + b64u(sig);
}
class AscError extends Error { constructor(public status: number, public code: string, msg: string) { super(msg); } }
async function asc(acc: any, path: string, init: RequestInit = {}, p8?: string) {
  const t = await ascToken(acc, p8);
  const r = await fetch(path.startsWith('http') ? path : ASC + path, { ...init, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const txt = await r.text(); let j: any = null; try { j = JSON.parse(txt); } catch { /* */ }
  if (!r.ok) {
    const e = j?.errors?.[0];
    throw new AscError(r.status, e?.code || 'HTTP_' + r.status, (e?.detail || e?.title || txt || '').slice(0, 300));
  }
  return j;
}
async function allDevices(acc: any, p8?: string) {
  const out: any[] = []; let url = '/devices?limit=200&fields[devices]=udid,deviceClass,status,name';
  for (let i = 0; i < 20 && url; i++) { const j = await asc(acc, url, {}, p8); out.push(...(j.data || [])); url = j.links?.next || ''; }
  return out;
}
function counts(list: any[]) {
  let iphones = 0, ipads = 0;
  for (const d of list) { const c = d.attributes?.deviceClass; if (c === 'IPAD') ipads++; else if (c === 'IPHONE' || c === 'IPOD') iphones++; }
  return { iphones, ipads };
}
const errText = (e: any) => (e instanceof AscError ? `${e.status} ${e.code}: ${e.message}` : String(e?.message || e)).slice(0, 400);

async function sync(acc: any, p8?: string) {
  try {
    const list = await allDevices(acc, p8); const c = counts(list);
    await db.from('dev_accounts').update({ status: acc.status === 'paused' || acc.status === 'dead' ? acc.status : 'ok', iphones_used: c.iphones, ipads_used: c.ipads, last_error: null, checked_at: new Date().toISOString() }).eq('id', acc.id);
    return { ok: true, ...c, total: list.length };
  } catch (e) {
    const dead = e instanceof AscError && (e.status === 401 || e.status === 403);
    await db.from('dev_accounts').update({ status: dead ? 'error' : acc.status, last_error: errText(e), checked_at: new Date().toISOString() }).eq('id', acc.id);
    return { ok: false, error: errText(e) };
  }
}

async function tgAdmins(text: string) {
  const tok = (Deno.env.get('TG_BOT_TOKEN') || '').trim(); if (!tok) return;
  const { data } = await db.from('profiles').select('tg_chat_id').eq('is_admin', true).not('tg_chat_id', 'is', null);
  for (const p of data || []) await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: p.tg_chat_id, text }) }).catch(() => {});
}
async function release(aid: string, cls: string) {
  const { data } = await db.from('dev_accounts').select('iphones_used,ipads_used').eq('id', aid).maybeSingle();
  if (!data) return;
  await db.from('dev_accounts').update(cls === 'IPAD' ? { ipads_used: Math.max(0, data.ipads_used - 1) } : { iphones_used: Math.max(0, data.iphones_used - 1) }).eq('id', aid);
}

async function register(deviceId: string) {
  const { data: dev } = await db.from('devices').select('*').eq('id', deviceId).maybeSingle();
  if (!dev) return { error: 'no_device' };
  if (dev.status === 'registered') return { status: 'registered', account_id: dev.account_id };
  if (dev.device_class === 'OTHER') { await db.from('devices').update({ status: 'failed', last_error: 'Поддерживаются только iPhone и iPad' }).eq('id', dev.id); return { status: 'failed' }; }
  const cls = dev.device_class;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: aid } = await db.rpc('claim_dev_slot', { p_class: cls });
    if (!aid) {
      await db.from('devices').update({ status: 'no_slots', last_error: 'Нет свободных мест в аккаунтах' }).eq('id', dev.id);
      const { count } = await db.from('devices').select('id', { count: 'exact', head: true }).eq('status', 'no_slots').gte('created_at', new Date(Date.now() - 1800e3).toISOString());
      if ((count || 0) <= 1) await tgAdmins('⚠️ جای خالی در حساب‌های اپل تمام شد.\nدستگاه‌های جدید در صف «منتظر جای خالی» هستند. یک حساب توسعه‌دهنده جدید در پنل اضافه کنید.');
      return { status: 'no_slots' };
    }
    const { data: acc } = await db.from('dev_accounts').select('*').eq('id', aid).single();
    const name = (dev.device_name || dev.product || 'iPhone').replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 30) + ' ' + dev.udid.slice(-5);
    try {
      const j = await asc(acc, '/devices', { method: 'POST', body: JSON.stringify({ data: { type: 'devices', attributes: { name, udid: dev.udid, platform: 'IOS' } } }) });
      await db.from('devices').update({ status: 'registered', account_id: aid, asc_device_id: j.data.id, last_error: null, registered_at: new Date().toISOString() }).eq('id', dev.id);
      return { status: 'registered', account_id: aid };
    } catch (e) {
      if (e instanceof AscError && e.status === 409) {
        // Already on this account? Use it. Otherwise the account is full or the UDID is invalid.
        try {
          const f = await asc(acc, '/devices?filter[udid]=' + encodeURIComponent(dev.udid) + '&limit=1');
          if (f.data?.length) {
            await release(aid, cls); await sync(acc);
            await db.from('devices').update({ status: 'registered', account_id: aid, asc_device_id: f.data[0].id, last_error: null, registered_at: new Date().toISOString() }).eq('id', dev.id);
            return { status: 'registered', account_id: aid };
          }
        } catch { /* */ }
        if (/udid|invalid/i.test(e.message) && !/maximum|limit/i.test(e.message)) {
          await release(aid, cls);
          await db.from('devices').update({ status: 'failed', last_error: errText(e) }).eq('id', dev.id);
          return { status: 'failed', error: errText(e) };
        }
        await sync(acc); // account full: refresh real counters, try the next one
        await db.from('dev_accounts').update(cls === 'IPAD' ? { ipads_used: acc.ipad_limit } : { iphones_used: acc.iphone_limit }).eq('id', aid);
        continue;
      }
      await release(aid, cls);
      if (e instanceof AscError && (e.status === 401 || e.status === 403)) {
        await db.from('dev_accounts').update({ status: 'error', last_error: errText(e), checked_at: new Date().toISOString() }).eq('id', aid);
        await tgAdmins(`⚠️ حساب اپل «${acc.label}» خطا داد و از چرخه خارج شد:\n${errText(e)}`);
        continue;
      }
      await db.from('devices').update({ status: 'failed', last_error: errText(e) }).eq('id', dev.id);
      return { status: 'failed', error: errText(e) };
    }
  }
  return { status: 'failed' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  let body: any; try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const bearer = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const internal = bearer === SRK;
  let isAdmin = internal;
  if (!internal) {
    const { data: u } = await db.auth.getUser(bearer);
    if (u?.user) { const { data: p } = await db.from('profiles').select('is_admin').eq('id', u.user.id).maybeSingle(); isAdmin = !!p?.is_admin; }
  }

  if (body.action === 'register') {
    if (!internal && !isAdmin) return json({ error: 'forbidden' }, 403);
    return json(await register(String(body.device_id)));
  }
  if (!isAdmin) return json({ error: 'forbidden' }, 403);

  if (body.action === 'add') {
    const label = String(body.label || '').trim().slice(0, 80);
    const issuer_id = String(body.issuer_id || '').trim();
    const key_id = String(body.key_id || '').trim().toUpperCase();
    const p8 = String(body.p8 || '').trim();
    if (!label || !/^[0-9a-f-]{36}$/i.test(issuer_id) || !/^[A-Z0-9]{10}$/.test(key_id) || !/BEGIN PRIVATE KEY/.test(p8))
      return json({ error: 'bad_input', message: 'Проверьте Issuer ID, Key ID и файл .p8' }, 400);
    try { await crypto.subtle.importKey('pkcs8', pemToDer(p8), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']); }
    catch { return json({ error: 'bad_key', message: 'Файл .p8 не похож на ключ App Store Connect' }, 400); }
    const probe = { id: 'probe-' + key_id, issuer_id, key_id, status: 'new' };
    let list: any[];
    try { list = await allDevices(probe, p8); }
    catch (e) { return json({ error: 'apple_rejected', message: 'Apple не принял ключ: ' + errText(e) }, 400); }
    finally { keyCache.delete(probe.id + key_id); }
    const c = counts(list);
    const { data: acc, error } = await db.from('dev_accounts').insert({
      label, issuer_id, key_id, status: 'ok', iphones_used: c.iphones, ipads_used: c.ipads, checked_at: new Date().toISOString(),
      iphone_limit: Math.min(100, Math.max(1, Number(body.iphone_limit) || 100)), renew_at: body.renew_at || null,
    }).select('*').single();
    if (error) return json({ error: 'exists', message: error.code === '23505' ? 'Этот ключ уже добавлен' : error.message }, 400);
    await db.rpc('dev_key_put', { p_account: acc.id, p_p8: p8 });
    return json({ ok: true, account: acc });
  }
  if (body.action === 'sync') {
    const { data: accs } = body.id ? await db.from('dev_accounts').select('*').eq('id', body.id) : await db.from('dev_accounts').select('*').neq('status', 'dead');
    const res: any = {};
    for (const a of accs || []) res[a.id] = await sync(a);
    return json({ ok: true, results: res });
  }
  if (body.action === 'retry') {
    const { data: list } = await db.from('devices').select('id').in('status', ['pending', 'no_slots', 'failed']).order('created_at').limit(40);
    const out: any = { registered: 0, left: 0 };
    for (const d of list || []) { const r = await register(d.id); if (r.status === 'registered') out.registered++; else { out.left++; if (r.status === 'no_slots') break; } }
    return json({ ok: true, ...out });
  }
  return json({ error: 'bad_action' }, 400);
});
