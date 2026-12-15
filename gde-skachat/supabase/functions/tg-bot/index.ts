import { createClient } from 'npm:@supabase/supabase-js@2';

// Telegram webhook for the catalog bot. Only accepts requests signed with the webhook secret.
const TOKEN = (Deno.env.get('TG_BOT_TOKEN') || '').trim();
const SITE = 'https://gde-skachat-mousavi8085.msk1.amvera.tech/';

async function tg(method: string, body: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}
async function hookSecret() {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kovcheg:' + TOKEN));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}
function fullName(u: any) { return [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 80); }

Deno.serve(async (req) => {
  if (!TOKEN) return new Response('not configured', { status: 503 });
  if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== await hookSecret()) return new Response('forbidden', { status: 403 });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const up = await req.json();

  try {
    if (up.message && up.message.chat?.type === 'private') {
      const m = up.message, text: string = m.text || '', chat = m.chat.id;
      const start = text.match(/^\/start(?:\s+([A-Za-z0-9_-]{8,64}))?/);
      if (start && start[1] && start[1].startsWith('d_')) {
        // developer connects App Store alerts from the partner panel
        const { data: rows } = await admin.from('profiles').update({ tg_chat_id: chat, tg_link_code: null }).eq('tg_link_code', start[1].slice(2)).select('company');
        if (rows && rows.length) {
          await tg('sendMessage', { chat_id: chat, text: '✅ Уведомления Ковчег Партнёр подключены.\nСюда придёт сообщение, если ваше приложение удалят из App Store или вернут.' });
        } else {
          await tg('sendMessage', { chat_id: chat, text: 'Ссылка устарела. Откройте профиль в Ковчег Партнёр и нажмите «Подключить Telegram» ещё раз.' });
        }
      } else if (start && start[1]) {
        const { data: row } = await admin.from('tg_logins').select('status,expires_at').eq('token', start[1]).maybeSingle();
        if (!row || row.status !== 'pending' || new Date(row.expires_at).getTime() < Date.now()) {
          await tg('sendMessage', { chat_id: chat, text: 'Ссылка для входа устарела. Вернитесь в «Где скачать» и нажмите «Войти через Telegram» ещё раз.' });
        } else {
          await tg('sendMessage', {
            chat_id: chat,
            text: '🔐 Вход в «Где скачать»\n\nПодтвердите, что это вы. Если вы не входили — нажмите «Отмена».',
            reply_markup: { inline_keyboard: [[{ text: '✅ Подтвердить вход', callback_data: 'ok:' + start[1] }], [{ text: 'Отмена', callback_data: 'no:' + start[1] }]] },
          });
        }
      } else if (/^\/stop/.test(text)) {
        await admin.from('tg_users').update({ notify: false }).eq('tg_id', m.from.id);
        await tg('sendMessage', { chat_id: chat, text: 'Уведомления выключены. Включить снова — /notify' });
      } else if (/^\/notify/.test(text)) {
        await admin.from('tg_users').update({ notify: true, chat_id: chat }).eq('tg_id', m.from.id);
        await tg('sendMessage', { chat_id: chat, text: 'Уведомления включены 🔔' });
      } else {
        await tg('sendMessage', {
          chat_id: chat,
          text: 'Это бот каталога «Где скачать».\n\nЗдесь вы подтверждаете вход и получаете уведомления, когда приложения, за которыми вы следите, удаляют или возвращают в App Store.\n\n/stop — выключить уведомления',
          reply_markup: { inline_keyboard: [[{ text: 'Открыть каталог', url: SITE }]] },
        });
      }
    } else if (up.callback_query) {
      const q = up.callback_query, data: string = q.data || '', from = q.from;
      const [act, token] = data.split(':');
      let msg = '';
      if (act === 'ok' || act === 'no') {
        const { data: rows } = await admin.from('tg_logins')
          .update(act === 'ok' ? { status: 'confirmed', tg_id: from.id, tg_name: fullName(from), tg_username: from.username || '' } : { status: 'denied' })
          .eq('token', token).eq('status', 'pending').gt('expires_at', new Date().toISOString()).select('token');
        if (!rows || !rows.length) msg = 'Ссылка уже использована или устарела.';
        else if (act === 'ok') {
          msg = '✅ Вход подтверждён. Вернитесь в «Где скачать» — вход завершится автоматически.\n\nТеперь сюда будут приходить уведомления о приложениях, за которыми вы следите.';
          await admin.from('tg_users').update({ chat_id: q.message?.chat?.id ?? from.id, notify: true }).eq('tg_id', from.id);
        } else msg = 'Вход отменён.';
        await tg('answerCallbackQuery', { callback_query_id: q.id });
        if (q.message) await tg('editMessageText', { chat_id: q.message.chat.id, message_id: q.message.message_id, text: msg });
      } else {
        await tg('answerCallbackQuery', { callback_query_id: q.id });
      }
    }
  } catch (e) { console.error(e); }
  return new Response('ok');
});
