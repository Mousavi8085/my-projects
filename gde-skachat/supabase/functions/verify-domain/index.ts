import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

async function txt(name: string): Promise<string[]> {
  const out: string[] = [];
  for (const url of [`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=TXT`, `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=TXT`]) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/dns-json' } });
      const j = await r.json();
      for (const a of j.Answer || []) if (a.type === 16) out.push(String(a.data).replace(/"\s*"/g, '').replace(/^"|"$/g, ''));
      if (out.length) break;
    } catch { /* try next */ }
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const auth = req.headers.get('Authorization') || '';
  const url = Deno.env.get('SUPABASE_URL')!;
  const user = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await user.auth.getUser();
  if (!u?.user) return json({ error: 'auth' }, 401);
  let body: { app_id?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: app } = await admin.from('apps').select('id, owner, domain, verify_code, status').eq('id', body.app_id || '').maybeSingle();
  if (!app || app.owner !== u.user.id) return json({ error: 'not_found' }, 404);
  if (!app.domain || !app.verify_code) return json({ error: 'no_domain' }, 400);
  const want = 'kovcheg-verify=' + app.verify_code;
  const recs = await txt(app.domain);
  if (!recs.some((r) => r.trim() === want)) return json({ ok: false, found: recs.length });
  await admin.from('apps').update({ verified: true, status: app.status === 'draft' ? 'review' : app.status }).eq('id', app.id);
  await admin.from('app_history').insert({ app_id: app.id, t: 'Домен подтверждён' });
  return json({ ok: true });
});
