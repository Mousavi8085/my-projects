import { createClient } from 'npm:@supabase/supabase-js@2';

// Checks the exact App Store link each developer entered, in that link's own storefront (/us/, /ru/, ...).
// - {app_id}: checks one app right away (called by a DB trigger when a link is added or changed)
// - {}:       checks every app that has a link (hourly cron; admins can force it from the panel)
// The App Store page itself decides (404 = removed). Apple's lookup API is cached and can lag for hours,
// so it is only used for the app name and as a fallback when the page cannot be reached.
// When an app disappears or comes back, a history entry is written and the developer gets a Telegram message.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
// Desktop UA: with an iPhone UA apps.apple.com redirects to itms-apps://, which fetch cannot follow.
const DESK = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const PANEL = 'https://gde-skachat-mousavi8085.msk1.amvera.tech/partner/';
const COUNTRY: Record<string, string> = { ru: 'Россия', us: 'США', kz: 'Казахстан', by: 'Беларусь', am: 'Армения', ae: 'ОАЭ', tr: 'Турция', ge: 'Грузия', uz: 'Узбекистан', kg: 'Кыргызстан', tj: 'Таджикистан' };

function idFrom(s: string): number | null {
  const m = s.match(/apps\.apple\.com\/[^\s"'<>]*?\/id(\d{6,12})/) || s.match(/itunes\.apple\.com\/[^\s"'<>]*?\/id(\d{6,12})/) || s.match(/[?&]id=(\d{6,12})/);
  return m ? Number(m[1]) : null;
}
function countryFrom(s: string): string | null {
  const m = s.match(/(?:apps|itunes)\.apple\.com\/([a-z]{2})\//i);
  return m ? m[1].toLowerCase() : null;
}

// Direct apps.apple.com links are read as-is; short links are followed to the real App Store URL.
async function resolve(url: string): Promise<{ id: number | null; country: string }> {
  if (/apple\.com/.test(url)) return { id: idFrom(url), country: countryFrom(url) || 'ru' };
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': DESK }, signal: ctl.signal });
    clearTimeout(t);
    let id = idFrom(r.url), c = countryFrom(r.url);
    if (!id) { const html = (await r.text()).slice(0, 300000); id = idFrom(html); c = c || countryFrom(html); }
    return { id, country: c || 'ru' };
  } catch { return { id: null, country: 'ru' }; }
}

async function lookup(ids: number[], country: string): Promise<Map<number, string>> {
  const found = new Map<number, string>();
  for (let i = 0; i < ids.length; i += 150) {
    const chunk = ids.slice(i, i + 150);
    const r = await fetch(`https://itunes.apple.com/lookup?id=${chunk.join(',')}&country=${country}&entity=software&_=${Date.now()}`, { headers: { 'User-Agent': UA }, cache: 'no-store' });
    if (!r.ok) throw new Error('lookup ' + r.status);
    const j = await r.json();
    for (const x of j.results || []) if (x.trackId) found.set(Number(x.trackId), String(x.trackName || ''));
  }
  return found;
}

// The store page: 200 = can be downloaded, 404 = removed. Anything else = unknown (use lookup).
async function pageState(id: number, country: string): Promise<'ok' | 'gone' | null> {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    const r = await fetch(`https://apps.apple.com/${country}/app/id${id}`, { redirect: 'follow', headers: { 'Cache-Control': 'no-cache' }, signal: ctl.signal });
    clearTimeout(t);
    try { await r.body?.cancel(); } catch { /* ignore */ }
    if (r.status === 404 || r.status === 410) return 'gone';
    if (r.status === 200) return 'ok';
    return null;
  } catch { return null; }
}

async function tgSend(chat: number, text: string) {
  const tok = (Deno.env.get('TG_BOT_TOKEN') || '').trim();
  if (!tok || !chat) return;
  await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, reply_markup: { inline_keyboard: [[{ text: 'Открыть Ковчег Партнёр', url: PANEL }]] } }),
  }).catch(() => {});
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let body: { app_id?: string } = {};
  try { body = await req.json(); } catch { /* empty body */ }
  const single = typeof body.app_id === 'string' && body.app_id.length > 0;

  let run: { id: number } | null = null;
  if (!single) {
    // Manual full runs from the panel must come from an admin; others are throttled to one per 10 minutes.
    let force = false;
    const auth = req.headers.get('Authorization') || '';
    if (auth.startsWith('Bearer ')) {
      const { data: u } = await admin.auth.getUser(auth.slice(7));
      if (u?.user) { const { data: p } = await admin.from('profiles').select('is_admin').eq('id', u.user.id).maybeSingle(); force = !!p?.is_admin; }
    }
    const { data: last } = await admin.from('monitor_runs').select('started_at').order('id', { ascending: false }).limit(1).maybeSingle();
    if (!force && last && Date.now() - new Date(last.started_at).getTime() < 10 * 60 * 1000) return json({ skipped: true });
    const { data: r } = await admin.from('monitor_runs').insert({}).select('id').single();
    run = r;
  }

  let q = admin.from('apps').select('id,name,owner,status,appstore,as_status,as_track_id,as_country').neq('appstore', '');
  if (single) q = q.eq('id', body.app_id!);
  const { data: apps, error } = await q;
  if (error) return json({ error: error.message }, 500);

  let unresolved = 0, changed = 0;
  const work: { a: any; id: number | null; country: string }[] = [];
  for (const a of apps || []) {
    let id: number | null = a.as_track_id ? Number(a.as_track_id) : null;
    let country: string = a.as_country || '';
    if (!id || !country) { const r = await resolve(a.appstore); id = id || r.id; country = country || r.country; }
    if (!id) unresolved++;
    work.push({ a, id, country });
  }

  const byCountry = new Map<string, number[]>();
  for (const w of work) if (w.id) { const l = byCountry.get(w.country) || []; l.push(w.id); byCountry.set(w.country, l); }
  const found = new Map<string, Map<number, string>>();
  for (const [c, ids] of byCountry) { try { found.set(c, await lookup([...new Set(ids)], c)); } catch { /* page check still decides */ } }

  // page checks, a few at a time
  const pages = new Map<string, 'ok' | 'gone' | null>();
  const keys = [...new Set(work.filter((w) => w.id).map((w) => w.country + ':' + w.id))];
  for (let i = 0; i < keys.length; i += 5) {
    await Promise.all(keys.slice(i, i + 5).map(async (k) => { const [c, id] = k.split(':'); pages.set(k, await pageState(Number(id), c)); }));
  }

  const now = new Date().toISOString();
  const chats = new Map<string, number | null>();
  async function chatOf(owner: string) {
    if (!chats.has(owner)) { const { data } = await admin.from('profiles').select('tg_chat_id').eq('id', owner).maybeSingle(); chats.set(owner, data?.tg_chat_id ?? null); }
    return chats.get(owner);
  }
  const results: unknown[] = [];
  for (const { a, id, country } of work) {
    const f = id ? found.get(country) : undefined;
    const page = id ? pages.get(country + ':' + id) ?? null : null;
    let next: string;
    if (!id) next = 'unknown';
    else if (page) next = page;
    else if (f) next = f.has(id) ? 'ok' : 'gone';
    else next = a.as_status || 'unknown';
    const upd: Record<string, unknown> = { as_status: next, as_checked_at: now, as_country: country };
    if (id) upd.as_track_id = id;
    if (id && f?.get(id)) upd.as_name = f.get(id);
    await admin.from('apps').update(upd).eq('id', a.id);
    results.push({ id: a.id, status: next, country, page, lookup: f ? (id ? f.has(id) : null) : null });

    const prev = a.as_status, where = 'App Store ' + (COUNTRY[country] ? '(' + COUNTRY[country] + ')' : '(' + country.toUpperCase() + ')');
    let t = '', msg = '';
    if (prev === 'ok' && next === 'gone') { t = 'Удалено из App Store'; msg = `🔴 Приложение «${a.name}» больше не доступно в ${where} по вашей ссылке.\n\nЕсли появилась новая ссылка — обновите её в панели, подписчики получат уведомление.`; }
    else if (prev === 'gone' && next === 'ok') { t = 'Вернулось в App Store'; msg = `🟢 Приложение «${a.name}» снова доступно в ${where}.`; }
    else if (prev === 'unknown' && next === 'gone') { t = 'Нет в App Store'; msg = `⚠️ По ссылке для «${a.name}» приложение не найдено в ${where}. Проверьте ссылку в панели.`; }
    else if (prev === 'unknown' && next === 'ok') { t = 'Ссылка App Store подтверждена'; }
    if (t) {
      if (t !== 'Ссылка App Store подтверждена') changed++;
      await admin.from('app_history').insert({ app_id: a.id, t });
    }
    if (msg) { const chat = await chatOf(a.owner); if (chat) await tgSend(chat, msg); }
  }
  if (run) await admin.from('monitor_runs').update({ finished_at: new Date().toISOString(), checked: work.length, changed, unresolved }).eq('id', run.id);
  return json({ ok: true, checked: work.length, changed, unresolved, results: single ? results : undefined });
});
