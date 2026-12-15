import { createClient } from 'npm:@supabase/supabase-js@2';

// Telegram sign-in for catalog users, confirmed inside the bot.
// start: creates a one-time token and returns the bot deep link (t.me/<bot>?start=<token>).
// poll:  once the user pressed "Confirm" in the bot, returns a one-time token_hash the client exchanges for a session.
// dev_link / dev_status / dev_unlink: developers (partner panel) connect Telegram for App Store alerts.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const tok = () => (Deno.env.get('TG_BOT_TOKEN') || '').trim();
const FN_URL = Deno.env.get('SUPABASE_URL') + '/functions/v1/tg-bot';
let botName = '';
let hookOk = false;

async function tg(method: string, body: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${tok()}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}
async function hookSecret() {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kovcheg:' + tok()));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}
async function ensureBot() {
  if (!botName) { const me = await tg('getMe', {}); if (!me.ok) throw new Error('bad_token'); botName = me.result.username; }
  if (!hookOk) {
    const r = await tg('setWebhook', { url: FN_URL, secret_token: await hookSecret(), allowed_updates: ['message', 'callback_query'], drop_pending_updates: false });
    hookOk = !!r.ok;
  }
}
function randToken(n: number) {
  const raw = crypto.getRandomValues(new Uint8Array(n));
  return btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!tok()) return json({ error: 'bot_not_configured' }, 503);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let body: { action?: string; token?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }

  if (body.action === 'start') {
    try { await ensureBot(); } catch { return json({ error: 'bad_token' }, 503); }
    const token = randToken(18);
    await admin.from('tg_logins').delete().lt('expires_at', new Date(Date.now() - 3600e3).toISOString());
    const { error } = await admin.from('tg_logins').insert({ token });
    if (error) return json({ error: 'failed' }, 500);
    return json({ token, bot: botName, url: `https://t.me/${botName}?start=${token}` });
  }

  if (body.action === 'poll') {
    const token = String(body.token || '').slice(0, 64);
    const { data: row } = await admin.from('tg_logins').select('*').eq('token', token).maybeSingle();
    if (!row || row.status === 'used') return json({ status: 'gone' });
    if (new Date(row.expires_at).getTime() < Date.now()) return json({ status: 'expired' });
    if (row.status !== 'confirmed') return json({ status: row.status });

    // single use
    const { data: claimed } = await admin.from('tg_logins').update({ status: 'used' }).eq('token', token).eq('status', 'confirmed').select('token');
    if (!claimed || !claimed.length) return json({ status: 'gone' });

    const email = `tg${row.tg_id}@telegram.local`;
    let { data: tu } = await admin.from('tg_users').select('user_id').eq('tg_id', row.tg_id).maybeSingle();
    if (!tu?.user_id) {
      const { data: cu, error: ce } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { tg_id: row.tg_id, name: row.tg_name, username: row.tg_username } });
      let uid = cu?.user?.id;
      if (ce && !uid) {
        const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        uid = list?.users.find((u) => u.email === email)?.id;
      }
      if (!uid) return json({ error: 'failed' }, 500);
      await admin.from('tg_users').upsert({ tg_id: row.tg_id, user_id: uid, name: row.tg_name || '', username: row.tg_username || '', chat_id: row.tg_id });
      tu = { user_id: uid };
    } else {
      await admin.from('tg_users').update({ name: row.tg_name || '', username: row.tg_username || '' }).eq('tg_id', row.tg_id);
    }
    const { data: link, error: le } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    if (le || !link?.properties?.hashed_token) return json({ error: 'failed' }, 500);
    return json({ status: 'ok', token_hash: link.properties.hashed_token, name: row.tg_name, username: row.tg_username });
  }

  if (body.action === 'dev_link' || body.action === 'dev_status' || body.action === 'dev_unlink') {
    const auth = req.headers.get('Authorization') || '';
    const { data: u } = await admin.auth.getUser(auth.replace(/^Bearer\s+/, ''));
    if (!u?.user) return json({ error: 'auth' }, 401);
    if (body.action === 'dev_status') {
      const { data: p } = await admin.from('profiles').select('tg_chat_id').eq('id', u.user.id).maybeSingle();
      return json({ linked: !!p?.tg_chat_id });
    }
    if (body.action === 'dev_unlink') {
      await admin.from('profiles').update({ tg_chat_id: null, tg_link_code: null }).eq('id', u.user.id);
      return json({ linked: false });
    }
    try { await ensureBot(); } catch { return json({ error: 'bad_token' }, 503); }
    const code = randToken(12);
    await admin.from('profiles').update({ tg_link_code: code }).eq('id', u.user.id);
    return json({ url: `https://t.me/${botName}?start=d_${code}` });
  }
  return json({ error: 'bad_action' }, 400);
});
