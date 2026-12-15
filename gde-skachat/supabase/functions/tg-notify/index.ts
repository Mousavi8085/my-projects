import { createClient } from 'npm:@supabase/supabase-js@2';

// Sends a Telegram message to every signed-in follower of an app when a public event is logged.
// Idempotent: each history row is sent at most once (tg_sent flag).
const TOKEN = Deno.env.get('TG_BOT_TOKEN') || '';
const SITE = 'https://gde-skachat-mousavi8085.msk1.amvera.tech/';

async function tg(method: string, body: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}
function text(name: string, t: string) {
  if (/^Удалено из App Store|^Нет в App Store/.test(t)) return `🔴 ${name} больше нет в App Store России.\n\nЕсли приложение уже установлено — не удаляйте его. Другие способы установки — в каталоге.`;
  if (/^Вернулось/.test(t)) return `🟢 ${name} снова доступен в App Store.`;
  if (/App Store/.test(t)) return `🔗 У ${name} новая ссылка App Store от разработчика.`;
  return `🌐 У ${name} новый адрес веб-версии.`;
}

Deno.serve(async (req) => {
  if (!TOKEN) return new Response(JSON.stringify({ skipped: 'no_bot' }));
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let body: { history_id?: number };
  try { body = await req.json(); } catch { return new Response('bad', { status: 400 }); }
  const { data: claimed } = await admin.from('app_history').update({ tg_sent: true }).eq('id', body.history_id || 0).eq('tg_sent', false).select('app_id,t');
  if (!claimed || !claimed.length) return new Response(JSON.stringify({ skipped: 'sent' }));
  const h = claimed[0];
  const { data: app } = await admin.from('apps').select('name,status').eq('id', h.app_id).maybeSingle();
  if (!app || app.status !== 'pub') return new Response(JSON.stringify({ skipped: 'not_pub' }));
  const { data: fol } = await admin.from('follows').select('user_id').eq('app_id', h.app_id).not('user_id', 'is', null);
  const uids = [...new Set((fol || []).map((f) => f.user_id))];
  if (!uids.length) return new Response(JSON.stringify({ sent: 0 }));
  const { data: users } = await admin.from('tg_users').select('chat_id').in('user_id', uids).eq('notify', true).not('chat_id', 'is', null);
  let sent = 0;
  for (const u of users || []) {
    const r = await tg('sendMessage', { chat_id: u.chat_id, text: text(app.name, h.t), reply_markup: { inline_keyboard: [[{ text: 'Открыть в каталоге', url: SITE }]] } });
    if (r.ok) sent++;
    await new Promise((res) => setTimeout(res, 40));
  }
  return new Response(JSON.stringify({ sent }));
});
