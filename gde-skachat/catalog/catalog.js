(function () {
  var I = {
    back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    share: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    bell: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    bellF: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a6 6 0 0 0-6 6c0 7-3 8-3 9h18c0-1-3-2-3-9a6 6 0 0 0-6-6z"/><path d="M10 19a2 2 0 0 0 4 0z"/></svg>',
    chev: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color:var(--sep);flex-shrink:0"><path d="M9 5l7 7-7 7"/></svg>',
    x: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    sm: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/></svg>',
    mic: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/></svg>',
    store: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',
    web: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3 3 3 15 0 18"/><path d="M12 3c-3 3-3 15 0 18"/></svg>',
    ark: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/></svg>',
    home: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.2l8.5 7.1V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1v-9.7z"/></svg>',
    grid: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2.2"/><rect x="13" y="3" width="8" height="8" rx="2.2"/><rect x="3" y="13" width="8" height="8" rx="2.2"/><rect x="13" y="13" width="8" height="8" rx="2.2"/></svg>',
    feed: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5v4.6l3.4 2-1 1.7L11 12.7V7z"/></svg>',
    find: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/></svg>',
    plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.6-4.2 4.6-6 8-6s6.4 1.8 8 6"/></svg>',
    tgm: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M21.5 4.2 2.9 11.4c-1.3.5-1.3 1.2-.2 1.6l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.5-1.4zM9.2 14.2l8.6-5.4c.4-.3.8-.1.5.2l-7.1 6.4-.3 3.3-1.7-4.5z"/></svg>',
    warn: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#B8860B" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.5v.01"/></svg>'
  };
  var KIND = {
    ok: { t: 'Есть в App Store', c: '#30D158', act: 'Открыть' },
    web: { t: 'Только веб-версия', c: '#FF9F0A', act: 'Веб' },
    ark: { t: 'Через Ковчег', c: '#0A84FF', act: 'Установить' },
    gone: { t: 'Удалено из App Store', c: '#FF453A', act: 'Что делать' }
  };
  var EV = { gone: { t: 'Удалено', c: '#FF453A' }, back: { t: 'Вернулось', c: '#30D158' }, link: { t: 'Новая ссылка', c: '#0A84FF' }, added: { t: 'В каталоге', c: '#BF5AF2' } };
  var MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  var sb = window.supabase.createClient('https://tfakhjzwxsvbcfuiqhrg.supabase.co', 'sb_publishable_7l563GFjobOZUWgx_ABTbw_E9lm4M3J', { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'gde-auth' } });
  var U = { user: null, name: '', username: '' }, LG = { token: null, url: null, at: 0, state: '', timer: null };
  var KEY = 'gde-skachat-v2', CKEY = 'gde-skachat-cache-v1', S, D = { apps: [], banners: [], cols: [], hero: [], top: [], ready: false };
  try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
  S.follow = S.follow || {}; S.seen = S.seen || 0;
  if (!S.dev) S.dev = Array.from((window.crypto || {}).getRandomValues ? crypto.getRandomValues(new Uint8Array(12)) : [Date.now() % 256]).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('') + Date.now().toString(16);
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  save();
  var V = { tab: 'home', screen: 'home', id: null, back: 'home', filter: 'all', q: '', sheet: null, plan: 'std', toast: '' };
  var standalone = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function app(id) { return D.apps.filter(function (a) { return a.id === id; })[0]; }
  function shade(hex) { var n = parseInt(String(hex || '#0A84FF').slice(1), 16); if (isNaN(n)) return '#0A5FD8'; var r = Math.max(0, (n >> 16) - 50), g = Math.max(0, ((n >> 8) & 255) - 50), b = Math.max(0, (n & 255) - 50); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); }
  function icon(a, s) { return '<div class="ai" style="width:' + s + 'px;height:' + s + 'px;border-radius:' + Math.round(s * .235) + 'px;font-size:' + Math.round(s * .44) + 'px;background:linear-gradient(145deg,' + a.g[0] + ',' + a.g[1] + ')">' + (a.icon ? '<img src="' + esc(a.icon) + '" alt="" loading="lazy">' : esc(a.letter)) + '</div>'; }
  function st(a) { var k = KIND[a.kind]; return '<span class="st"><span class="dot" style="background:' + k.c + '"></span>' + k.t + '</span>'; }
  function actBtn(a, cls) { var k = KIND[a.kind]; return '<button class="pill ' + (a.kind === 'ark' ? 'blue' : 'soft') + (cls ? ' ' + cls : '') + '" data-a="act" data-id="' + a.id + '">' + k.act + '</button>'; }
  function dlabel(iso) { var d = new Date(iso); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); }
  function evKind(t) {
    if (/^Опубликовано/.test(t)) return 'added';
    if (/^Удалено из App Store|^Нет в App Store/.test(t)) return 'gone';
    if (/^Вернулось в App Store/.test(t)) return 'back';
    if (/App Store/.test(t) && /^Обновлена/.test(t)) return 'back';
    if (/^Обновлена/.test(t)) return 'link';
    return null;
  }
  function evText(k, t) { return k === 'added' ? 'Добавлено в каталог' : k === 'gone' ? 'Приложение недоступно в App Store России' : k === 'back' ? (/^Вернулось/.test(t) ? 'Снова доступно в App Store' : 'Новая ссылка App Store от разработчика') : 'Новый адрес веб-версии'; }

  function mapApp(r) {
    var ev = (r.app_history || []).map(function (h) { var k = evKind(h.t); return k ? { k: k, d: dlabel(h.created_at), o: new Date(h.created_at).getTime(), t: evText(k, h.t) } : null; })
      .filter(Boolean).sort(function (x, y) { return y.o - x.o; });
    return { id: r.id, name: r.name, sub: r.descr || r.cat, cat: r.cat, kind: r.appstore && r.as_status !== 'gone' ? 'ok' : r.web ? 'web' : 'gone', g: [r.color || '#0A84FF', shade(r.color)], letter: (r.name || '?').charAt(0).toUpperCase(),
      icon: r.icon_url, store: r.appstore, web: r.web, shots: r.shots || [], full: r.full_desc, whatsnew: r.whatsnew, version: r.version, size: r.size, age: r.age, langs: r.langs, ev: ev };
  }
  function apply(raw) {
    D.apps = (raw.apps || []).map(mapApp);
    D.banners = raw.banners || []; D.cols = raw.cols || [];
    D.hero = []; D.top = [];
    (raw.show || []).forEach(function (s) { D[s.slot] = (s.app_ids || []).filter(app); });
    D.ready = true;
  }
  function load() {
    return Promise.all([
      sb.from('apps').select('id,name,cat,descr,color,web,appstore,icon_url,shots,full_desc,whatsnew,version,size,age,langs,as_status,app_history(id,t,created_at)').eq('status', 'pub').order('name'),
      sb.from('banners').select('id,title,subtitle,image_url,bg,app_id,url').order('sort').order('created_at', { ascending: false }),
      sb.from('collections').select('id,title,app_ids').eq('active', true).order('sort').order('created_at'),
      sb.from('showcase').select('slot,app_ids')
    ]).then(function (r) {
      r.forEach(function (x) { if (x.error) throw x.error; });
      var raw = { apps: r[0].data, banners: r[1].data, cols: r[2].data, show: r[3].data };
      try { localStorage.setItem(CKEY, JSON.stringify(raw)); } catch (e) {}
      apply(raw); render(); seenBanners();
    });
  }
  function track(id, kind) { sb.from('app_events').insert({ app_id: id, kind: kind }).then(function () {}); }
  var bannerSeen = {};
  function seenBanners() { if (V.screen !== 'home') return; D.banners.forEach(function (b) { if (!bannerSeen[b.id]) { bannerSeen[b.id] = 1; sb.rpc('banner_hit', { p_id: b.id, p_click: false }).then(function () {}); } }); }

  function allEv() { var out = []; D.apps.forEach(function (a) { a.ev.forEach(function (e) { out.push({ a: a, e: e, o: e.o }); }); }); return out.sort(function (x, y) { return y.o - x.o; }); }
  function newCount() { return allEv().filter(function (x) { return x.o > S.seen; }).length; }
  function toast(t) { V.toast = t; render(); setTimeout(function () { V.toast = ''; render(); }, 2600); }
  function today() { try { return new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { return ''; } }
  function hdr(title, sub, withBell) {
    var nc = newCount();
    return '<div class="hdr"><div><div class="date">' + esc(sub) + '</div><h1 class="title">' + title + '</h1></div>' +
      (withBell ? '<div style="display:flex;gap:10px">' + (U.user ? '<button class="gbtn glass" data-a="sheet" data-s="acc" aria-label="Профиль" style="font-weight:700;font-size:17px;background:linear-gradient(150deg,#2AABEE,#229ED9);color:#fff;border-color:rgba(255,255,255,.6)">' + esc((U.name || '?').charAt(0).toUpperCase()) + '</button>' : '<button class="gbtn glass" data-a="sheet" data-s="acc" aria-label="Войти">' + I.user + '</button>') + '<button class="gbtn glass" data-a="sheet" data-s="notif" aria-label="Уведомления">' + (S.notif ? I.bellF : I.bell) + (nc ? '<span class="badge-dot"></span>' : '') + '</button></div>' : '') + '</div>';
  }
  function row(a) {
    return '<div class="row"><button class="rb" data-a="open" data-id="' + a.id + '" aria-label="' + esc(a.name) + '">' + icon(a, 52) + '</button><span class="row-in"><button class="rb row-t" data-a="open" data-id="' + a.id + '"><span class="nm">' + esc(a.name) + '</span>' + st(a) + '</button>' + actBtn(a) + '</span></div>';
  }
  function tile(a) {
    return '<div class="tile glass"><div class="top">' + icon(a, 56) + '<div style="min-width:0"><div class="nm">' + esc(a.name) + '</div>' + st(a) + '</div></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><button class="link" data-a="open" data-id="' + a.id + '">Подробнее</button>' + actBtn(a) + '</div></div>';
  }
  function mini(a) { return '<button class="mini" data-a="open" data-id="' + a.id + '">' + icon(a, 64) + '<span>' + esc(a.name) + '</span></button>'; }
  function loading() { return '<div class="empty">Загрузка…</div>'; }

  /* ---------- screens ---------- */
  function scHome() {
    var install = standalone || S.hideInstall ? '' :
      '<div class="card glass"><span class="ico" style="background:linear-gradient(145deg,#0A84FF,#5E5CE6)">' + I.share.replace('currentColor', '#fff') + '</span><div class="ct"><b>Установите на экран «Домой»</b><span>Нажмите «Поделиться» в Safari, затем «На экран „Домой“». Так придут уведомления.</span></div><button class="x" data-a="hideinstall" aria-label="Скрыть">' + I.x + '</button></div>';
    if (!D.ready) return '<div class="page">' + hdr('Где скачать', today(), true) + install + loading() + '</div>';
    if (!D.apps.length) return '<div class="page">' + hdr('Где скачать', today(), true) + install + '<div class="empty">Каталог скоро пополнится.<br>Включите уведомления — сообщим о новых приложениях.</div><button class="btn" data-a="sheet" data-s="notif">Включить уведомления</button></div>';
    var banners = D.banners.length ? '<div class="rail">' + D.banners.map(function (b) {
      return '<button class="ban" data-a="ban" data-id="' + b.id + '" style="background:' + (b.image_url ? 'center/cover no-repeat url(' + esc(b.image_url) + ')' : esc(b.bg || '#0A84FF')) + '"><span class="ad">Реклама</span><b>' + esc(b.title) + '</b>' + (b.subtitle ? '<span>' + esc(b.subtitle) + '</span>' : '') + '</button>';
    }).join('') + '</div>' : '';
    var h = D.hero[0] && app(D.hero[0]);
    var hero = h ? '<button class="hero" data-a="open" data-id="' + h.id + '" style="background:linear-gradient(150deg,' + h.g[0] + ',' + h.g[1] + ' 70%,#1B1464)"><span class="hico" style="overflow:hidden">' + (h.icon ? '<img src="' + esc(h.icon) + '" alt="" style="width:100%;height:100%;object-fit:cover">' : esc(h.letter)) + '</span>' +
      '<span class="chip">Приложение дня</span><h3>' + esc(h.name) + '</h3><p>' + esc(h.sub) + '. Все способы установки — внутри.</p></button>' : '';
    var topIds = D.top.length ? D.top : [];
    var top = topIds.length ? '<div><div class="sech"><h2 class="h2">Топ</h2></div><div class="rail">' + topIds.map(function (id) { return tile(app(id)); }).join('') + '</div></div>' : '';
    var missing = D.apps.filter(function (a) { return a.kind !== 'ok'; });
    var miss = !topIds.length && missing.length ? '<div><div class="sech"><h2 class="h2">Нет в App Store</h2><button class="link" data-a="tab" data-to="cat" data-f="missing">Все</button></div><div class="rail">' + missing.map(tile).join('') + '</div></div>' : '';
    var cols = D.cols.map(function (c) {
      var list = c.app_ids.map(app).filter(Boolean); if (!list.length) return '';
      return '<div><div class="sech"><h2 class="h2">' + esc(c.title) + '</h2></div><div class="rail" style="gap:14px">' + list.map(mini).join('') + '</div></div>';
    }).join('');
    var notifCard = S.notif || U.user ? '' :
      '<div class="card glass"><span class="ico" style="background:linear-gradient(145deg,#FF453A,#FF2D55)">' + I.bellF.replace('currentColor', '#fff') + '</span><div class="ct"><b>Узнавайте первыми</b><span>Сообщим, когда приложение удалят или вернут в App Store.</span></div><button class="pill blue" data-a="sheet" data-s="notif">Включить</button></div>';
    return '<div class="page">' + hdr('Где скачать', today(), true) + install + banners + hero + top + miss + cols + notifCard +
      '<div style="display:flex;flex-direction:column;gap:10px"><div class="sech"><h2 class="h2">Все приложения</h2><button class="link" data-a="tab" data-to="cat">Каталог</button></div><div class="group">' + D.apps.map(row).join('') + '</div></div>' +
      '<p class="fine">Неофициальный гид. Ссылки ведут на официальные страницы разработчиков.</p></div>';
  }

  function scCat() {
    var f = V.filter, list = D.apps.filter(function (a) { return f === 'all' || (f === 'missing' ? a.kind !== 'ok' : a.kind === 'ok'); });
    var defs = [['all', 'Все'], ['missing', 'Нет в App Store'], ['ok', 'Доступны']];
    var cats = {}; list.forEach(function (a) { (cats[a.cat] = cats[a.cat] || []).push(a); });
    return '<div class="page">' + hdr('Каталог', D.apps.length + ' прил.', true) +
      '<div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">' + defs.map(function (d) { return '<button class="' + (f === d[0] ? 'on' : '') + '" data-a="filter" data-f="' + d[0] + '">' + d[1] + '</button>'; }).join('') + '</div>' +
      (!D.ready ? loading() : list.length ? Object.keys(cats).map(function (c) { return '<div style="display:flex;flex-direction:column;gap:8px"><div class="sech"><h2 class="h2" style="font-size:20px">' + esc(c) + '</h2></div><div class="group">' + cats[c].map(row).join('') + '</div></div>'; }).join('') : '<div class="empty">Пусто</div>') + '</div>';
  }

  function scFeed() {
    var ev = allEv();
    var html = '<div class="page">' + hdr('Лента', 'Что изменилось', true) +
      (!D.ready ? loading() : ev.length ? '<div class="tl">' + ev.map(function (x) {
        var k = EV[x.e.k];
        return '<button class="ev glass" style="--c:' + k.c + '" data-a="open" data-id="' + x.a.id + '">' + icon(x.a, 44) + '<span style="flex:1;min-width:0"><span class="kind">' + k.t + ' · ' + esc(x.e.d) + '</span><b style="display:block;font-size:16px;margin-top:2px">' + esc(x.a.name) + '</b><small>' + esc(x.e.t) + '</small></span>' + I.chev + '</button>';
      }).join('') + '</div>' : '<div class="empty">Пока изменений нет</div>') + '</div>';
    var top = ev.length ? ev[0].o : 0; if (top > S.seen) { S.seen = top; save(); }
    return html;
  }

  function results() {
    var q = V.q.trim().toLowerCase();
    if (!q) return '';
    var list = D.apps.filter(function (a) { return (a.name + ' ' + a.sub + ' ' + a.cat).toLowerCase().indexOf(q) >= 0; });
    return list.length ? '<div class="group">' + list.map(row).join('') + '</div>' : '<div class="empty">Ничего не нашли по запросу «' + esc(V.q) + '».<br>Напишите нам — добавим приложение.</div>';
  }
  function scFind() {
    var pop = []; D.apps.forEach(function (a) { if (pop.indexOf(a.cat) < 0) pop.push(a.cat); });
    return '<div class="page">' + hdr('Поиск', 'Найдите приложение', false) +
      '<label class="search glass" for="q">' + I.sm + '<input id="q" type="search" data-q="1" value="' + esc(V.q) + '" placeholder="Приложения, банки, сервисы" aria-label="Поиск" enterkeyhint="search"><button class="x" style="background:none;width:36px;height:36px;color:var(--text)" data-a="focus" aria-label="Диктовка">' + I.mic + '</button></label>' +
      '<div id="res">' + results() + '</div>' +
      (pop.length ? '<div style="display:flex;flex-direction:column;gap:10px"><div class="sech"><h2 class="h2" style="font-size:20px">Категории</h2></div><div class="chips">' + pop.slice(0, 8).map(function (p) { return '<button class="glass" data-a="pop" data-v="' + esc(p) + '">' + esc(p) + '</button>'; }).join('') + '</div></div>' : '') + '</div>';
  }

  function way(icon_, bg, title, text, btn) { return '<div class="way glass"><div class="wt"><span class="ico" style="background:' + bg + '">' + icon_ + '</span><b style="font-size:17px">' + title + '</b></div><p>' + text + '</p>' + btn + '</div>'; }
  function scApp() {
    var a = app(V.id); if (!a) return scHome();
    var k = KIND[a.kind], f = !!S.follow[a.id];
    var ways = [];
    if (a.store && a.kind === 'ok') ways.push(way(I.store, 'linear-gradient(145deg,#0A84FF,#5E5CE6)', 'App Store', 'Официальная ссылка разработчика. Название в App Store может отличаться — это нормально.', '<a class="pill blue" style="align-self:flex-start" href="' + esc(a.store) + '" target="_blank" rel="noopener" data-a="go" data-k="appstore" data-id="' + a.id + '">Открыть в App Store</a>'));
    if (a.web) ways.push(way(I.web, 'linear-gradient(145deg,#FF9F0A,#F26B1D)', 'Веб-версия', 'Откройте в Safari, нажмите «Поделиться» → «На экран „Домой“». Работает без App Store.', '<a class="pill soft" style="align-self:flex-start" href="' + esc(a.web) + '" target="_blank" rel="noopener" data-a="go" data-k="web" data-id="' + a.id + '">Открыть сайт</a>'));
    ways.push(way(I.ark, 'linear-gradient(145deg,#30D158,#1E9E43)', 'Через Ковчег', 'Если приложение удалят из App Store — установите полную версию через Ковчег.', '<button class="pill soft" style="align-self:flex-start" data-a="sheet" data-s="ark">Как это работает</button>'));
    var L = (a.langs || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    return '<div class="page"><div class="nav"><button class="gbtn glass" data-a="goback" aria-label="Назад">' + I.back + '</button><button class="gbtn glass" data-a="share" aria-label="Поделиться">' + I.share + '</button></div>' +
      '<div class="dhero" style="--glow:' + a.g[0] + '66">' + icon(a, 116) + '<div><h1 class="title" style="font-size:30px">' + esc(a.name) + '</h1><div style="color:var(--sub);font-size:16px;margin-top:4px">' + esc(a.sub) + '</div></div>' +
      '<span class="cap glass"><span class="dot" style="background:' + k.c + '"></span>' + k.t + '</span>' +
      (a.store && a.kind !== 'ok' ? '<div class="note" style="text-align:left">' + I.warn + '<div style="font-size:14px;line-height:1.4"><b>Сейчас нет в App Store России.</b> Если уже установлено — не удаляйте. Включите колокольчик: сообщим, когда вернётся.</div></div>' : '') +
      '<div class="acts"><button class="big" data-a="act" data-id="' + a.id + '">' + k.act + '</button><button class="gbtn glass" style="width:50px;height:50px;color:' + (f ? 'var(--blue)' : 'var(--text)') + '" data-a="follow" data-id="' + a.id + '" aria-label="' + (f ? 'Не следить' : 'Следить') + '">' + (f ? I.bellF : I.bell) + '</button></div></div>' +
      '<div class="strip glass"><div><span>Возраст</span><b>' + esc(a.age || '12+') + '</b></div><div><span>Версия</span><b>' + esc(a.version || '—') + '</b></div><div><span>' + (a.size ? 'Размер' : 'Категория') + '</span><b style="font-size:15px">' + esc(a.size || a.cat) + '</b></div></div>' +
      (a.shots.length ? '<div class="shots">' + a.shots.map(function (s) { return '<img src="' + esc(s) + '" alt="" loading="lazy">'; }).join('') + '</div>' : '') +
      '<div style="display:flex;flex-direction:column;gap:10px"><div class="sech"><h2 class="h2">Как установить</h2></div>' + ways.join('') + '</div>' +
      (a.whatsnew ? '<div style="display:flex;flex-direction:column;gap:10px"><div class="sech"><h2 class="h2">Что нового</h2>' + (a.version ? '<span style="color:var(--sub);font-size:15px">' + esc(a.version) + '</span>' : '') + '</div><div class="txt glass">' + esc(a.whatsnew) + '</div></div>' : '') +
      (a.full ? '<div style="display:flex;flex-direction:column;gap:10px"><div class="sech"><h2 class="h2">Описание</h2></div><div class="txt glass">' + esc(a.full) + '</div>' + (L.length ? '<p class="fine" style="text-align:left;padding:0 4px">Языки: ' + esc(L.join(', ')) + '</p>' : '') + '</div>' : '') +
      '<div class="note">' + I.warn + '<div><b style="font-size:15px">Уже установлено? Не удаляйте</b><div style="font-size:14px;color:var(--sub);margin-top:2px;line-height:1.4">Установленное приложение работает, даже если его убрали из App Store.</div></div></div>' +
      (a.ev.length ? '<div style="display:flex;flex-direction:column;gap:10px"><div class="sech"><h2 class="h2">История</h2></div><div class="tl">' + a.ev.map(function (e) {
        var kk = EV[e.k]; return '<div class="ev glass" style="--c:' + kk.c + '"><span style="flex:1"><span class="kind">' + kk.t + ' · ' + esc(e.d) + '</span><small style="color:var(--text);font-size:15px">' + esc(e.t) + '</small></span></div>';
      }).join('') + '</div></div>' : '') +
      '<p class="fine">Неофициальный гид. Ковчег не связан с разработчиком приложения.</p></div>';
  }

  function sheet() {
    if (!V.sheet) return '';
    var body;
    if (V.sheet === 'acc') {
      var tgb = 'background:linear-gradient(150deg,#2AABEE,#229ED9);color:#fff;display:flex;align-items:center;justify-content:center;gap:8px';
      if (U.user) body = '<div style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center"><span class="ico" style="width:72px;height:72px;border-radius:99px;font-size:30px;font-weight:700;' + tgb + '">' + esc((U.name || '?').charAt(0).toUpperCase()) + '</span>' +
        '<h2 class="h2" style="font-size:24px">' + esc(U.name || 'Пользователь Telegram') + '</h2>' + (U.username ? '<div style="color:var(--sub)">@' + esc(U.username) + '</div>' : '') + '</div>' +
        '<div class="note" style="background:rgba(42,171,238,.12);border-color:rgba(42,171,238,.35)">' + I.bellF.replace('currentColor', '#229ED9') + '<div style="font-size:14px;line-height:1.4">Уведомления о приложениях, за которыми вы следите, приходят в Telegram-бот. Подписки сохранены в аккаунте и доступны на всех устройствах.</div></div>' +
        '<button class="btn plain" data-a="logout" style="color:#FF3B30">Выйти</button><button class="btn plain" data-a="close">Готово</button>';
      else if (LG.state === 'wait') body = '<div style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center"><span class="ico" style="width:64px;height:64px;border-radius:18px;' + tgb + '">' + I.tgm + '</span><h2 class="h2" style="font-size:22px">Подтвердите вход в Telegram</h2>' +
        '<p style="margin:0;color:var(--sub);font-size:16px;line-height:1.45">В боте нажмите «Start», затем «✅ Подтвердить вход» и вернитесь сюда — вход завершится сам.</p></div>' +
        '<a class="btn" href="' + esc(LG.url) + '" target="_blank" rel="noopener" style="' + tgb + ';text-decoration:none">Открыть Telegram ещё раз</a><button class="btn plain" data-a="lgcancel">Отмена</button>';
      else body = '<div style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center"><span class="ico" style="width:64px;height:64px;border-radius:18px;' + tgb + '">' + I.tgm + '</span><h2 class="h2" style="font-size:24px">Вход через Telegram</h2>' +
        '<p style="margin:0;color:var(--sub);font-size:16px;line-height:1.45">Подписки сохранятся на всех устройствах, а уведомления об удалении и возвращении приложений будут приходить в Telegram. Без пароля и номера телефона.</p></div>' +
        (LG.url ? '<a class="btn" data-a="lggo" href="' + esc(LG.url) + '" target="_blank" rel="noopener" style="' + tgb + ';text-decoration:none">' + I.tgm + 'Войти через Telegram</a>' : '<button class="btn" disabled style="' + tgb + ';opacity:.6">' + (LG.state === 'err' ? 'Вход через Telegram скоро будет доступен' : 'Подготовка…') + '</button>') +
        '<button class="btn plain" data-a="close">Не сейчас</button>';
    } else if (V.sheet === 'notif') {
      body = '<div style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center"><span class="ico" style="width:64px;height:64px;border-radius:18px;background:linear-gradient(145deg,#FF453A,#FF2D55)">' + I.bellF.replace('currentColor', '#fff').replace(/width="22" height="22"/, 'width="32" height="32"') + '</span>' +
        '<h2 class="h2" style="font-size:24px">' + (S.notif ? 'Уведомления включены' : 'Включите уведомления') + '</h2><p style="margin:0;color:var(--sub);font-size:16px;line-height:1.45">Сообщим, когда приложение удалят из App Store, вернут или появится новая ссылка. Только важное.</p></div>' +
        (!standalone ? '<div class="note">' + I.warn + '<div style="font-size:14px;line-height:1.4">На iPhone уведомления работают, только если гид добавлен на экран «Домой»: «Поделиться» → «На экран „Домой“».</div></div>' : '') +
        (U.user ? '' : '<button class="btn plain" data-a="sheet" data-s="acc" style="color:#229ED9">Получать уведомления в Telegram</button>') + (S.notif ? '<button class="btn plain" data-a="testnotif">Отправить тестовое уведомление</button>' : '<button class="btn" data-a="notifon">Включить</button>') +
        '<button class="btn plain" data-a="close">' + (S.notif ? 'Готово' : 'Не сейчас') + '</button>';
    } else {
      var plans = [['std', 'Стандарт', '1 год, гарантия 30 дней', '990 ₽'], ['pro', 'Премиум', '1 год, полная гарантия переустановки', '1 990 ₽']];
      body = '<h2 class="h2" style="font-size:24px">Установка через Ковчег</h2><p style="margin:0;color:var(--sub);font-size:16px;line-height:1.45">Полные версии приложений, которых нет в App Store. Прямо из Safari — без компьютера и джейлбрейка.</p>' +
        '<ul class="steps"><li><i>1</i>Подключаете iPhone к Ковчегу</li><li><i>2</i>Оплачиваете картой Мир, СБП или USDT</li><li><i>3</i>Устанавливаете приложения одним нажатием</li></ul>' +
        plans.map(function (p) { return '<button class="plan' + (V.plan === p[0] ? ' on' : '') + '" data-a="plan" data-p="' + p[0] + '"><span><b style="display:block;font-size:17px">' + p[1] + '</b><span style="font-size:14px;color:var(--sub)">' + p[2] + '</span></span><b style="font-size:18px;white-space:nowrap">' + p[3] + '</b></button>'; }).join('') +
        '<button class="btn" data-a="waitlist">' + (S.wait ? 'Вы в списке ожидания ✓' : 'Встать в список ожидания') + '</button>' +
        '<p class="fine" style="margin:0">Запуск скоро. Цены предварительные, сейчас ничего не списывается.</p>';
    }
    return '<div class="sheet-bg" data-bg="1"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + body + '</div></div>';
  }

  function tabbar() {
    var nc = newCount();
    var tabs = [['home', 'Главная', I.home], ['cat', 'Каталог', I.grid], ['feed', 'Лента' + (nc ? ' •' : ''), I.feed], ['find', 'Поиск', I.find]];
    return '<nav class="tabbar glass" aria-label="Разделы">' + tabs.map(function (t) { return '<button class="tab' + (V.tab === t[0] ? ' on' : '') + '" data-a="tab" data-to="' + t[0] + '">' + t[2] + t[1] + '</button>'; }).join('') + '</nav>';
  }

  function render() {
    var m = { home: scHome, cat: scCat, feed: scFeed, find: scFind, app: scApp };
    var html = m[V.screen]() + tabbar() + sheet() + (V.toast ? '<div class="toast glass" role="status">' + esc(V.toast) + '</div>' : '');
    var y = window.scrollY; document.getElementById('app').innerHTML = html; window.scrollTo(0, y);
  }
  function go(s) { V.screen = s; if (s !== 'app') V.tab = s; window.scrollTo(0, 0); render(); if (s === 'home') seenBanners(); }

  function notify(title, body) {
    if (!('serviceWorker' in navigator)) { try { new Notification(title, { body: body }); } catch (e) {} return; }
    navigator.serviceWorker.ready.then(function (r) { r.showNotification(title, { body: body, icon: '/icon-192.png', badge: '/icon-192.png' }); }).catch(function () {});
  }
  function fn(name, body) { return sb.functions.invoke(name, { body: body }).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function prepLogin() {
    if (U.user || (LG.url && Date.now() - LG.at < 8 * 60e3)) return;
    LG.url = null; LG.state = '';
    fn('tg-login', { action: 'start' }).then(function (d) { LG.token = d.token; LG.url = d.url; LG.at = Date.now(); if (V.sheet === 'acc') render(); })
      .catch(function () { LG.state = 'err'; if (V.sheet === 'acc') render(); });
  }
  function stopPoll() { clearInterval(LG.timer); LG.timer = null; }
  function poll() {
    stopPoll(); var tries = 0;
    LG.timer = setInterval(function () {
      if (++tries > 300) { stopPoll(); LG.state = ''; LG.url = null; render(); return; }
      fn('tg-login', { action: 'poll', token: LG.token }).then(function (d) {
        if (d.status === 'pending') return;
        stopPoll();
        if (d.status === 'ok') return sb.auth.verifyOtp({ token_hash: d.token_hash, type: 'magiclink' }).then(function (r) {
          if (r.error) throw r.error;
          LG.state = ''; LG.url = null; V.sheet = null;
          return setUser(r.data.user).then(function () { toast('Вы вошли как ' + (U.name || 'пользователь Telegram')); });
        });
        LG.state = ''; LG.url = null; render(); prepLogin();
        toast(d.status === 'denied' ? 'Вход отменён' : 'Ссылка устарела, попробуйте ещё раз');
      }).catch(function () {});
    }, 2000);
  }
  function setUser(u) {
    U.user = u || null;
    if (!u) { U.name = ''; U.username = ''; render(); return Promise.resolve(); }
    var m = u.user_metadata || {}; U.name = m.name || ''; U.username = m.username || '';
    return sb.from('tg_users').select('name,username').eq('user_id', u.id).maybeSingle().then(function (r) {
      if (r.data) { U.name = r.data.name || U.name; U.username = r.data.username || U.username; }
      // merge local follows into the account, then take the account's list
      var local = Object.keys(S.follow).filter(function (k) { return S.follow[k]; });
      return Promise.all(local.map(function (id) { return sb.from('follows').insert({ app_id: id, device_id: 'u_' + u.id, user_id: u.id }).then(function () {}); }));
    }).then(function () {
      return sb.from('follows').select('app_id').eq('user_id', u.id);
    }).then(function (r) {
      if (r.data) { S.follow = {}; r.data.forEach(function (f) { S.follow[f.app_id] = true; }); save(); }
      render();
    });
  }
  function devId() { return U.user ? 'u_' + U.user.id : S.dev; }
  function openApp(id) { V.back = V.screen === 'app' ? V.back : V.screen; V.id = id; track(id, 'view'); go('app'); }

  document.addEventListener('input', function (e) {
    if (e.target.dataset.q) { V.q = e.target.value; var r = document.getElementById('res'); if (r) r.innerHTML = results(); }
  });
  document.addEventListener('click', function (e) {
    if (e.target.dataset && e.target.dataset.bg) { V.sheet = null; render(); return; }
    var el = e.target.closest('[data-a]'); if (!el) return;
    var a = el.dataset.a, d = el.dataset;
    if (a === 'tab') { if (d.f) V.filter = d.f; go(d.to); }
    else if (a === 'open') openApp(d.id);
    else if (a === 'goback') { go(V.back || 'home'); }
    else if (a === 'go') track(d.id, d.k);
    else if (a === 'ban') {
      var b = D.banners.filter(function (x) { return x.id === d.id; })[0]; if (!b) return;
      sb.rpc('banner_hit', { p_id: b.id, p_click: true }).then(function () {});
      if (b.app_id && app(b.app_id)) openApp(b.app_id); else if (b.url) window.open(b.url, '_blank', 'noopener');
    }
    else if (a === 'act') {
      var ap = app(d.id);
      if (ap.kind === 'ok') { track(ap.id, 'appstore'); window.open(ap.store, '_blank', 'noopener'); }
      else if (ap.kind === 'web') { track(ap.id, 'web'); window.open(ap.web, '_blank', 'noopener'); }
      else { V.sheet = 'ark'; render(); }
    }
    else if (a === 'sheet') { V.sheet = d.s; if (d.s === 'acc') prepLogin(); render(); }
    else if (a === 'lggo') { if (!LG.url) { e.preventDefault(); return; } LG.state = 'wait'; poll(); setTimeout(render, 50); }
    else if (a === 'lgcancel') { stopPoll(); LG.state = ''; LG.url = null; V.sheet = null; render(); }
    else if (a === 'logout') { sb.auth.signOut().then(function () { S.follow = {}; save(); V.sheet = null; setUser(null); toast('Вы вышли'); }); }
    else if (a === 'close') { if (LG.state !== 'wait') stopPoll(); V.sheet = null; render(); }
    else if (a === 'filter') { V.filter = d.f; render(); }
    else if (a === 'plan') { V.plan = d.p; render(); }
    else if (a === 'waitlist') { S.wait = 1; save(); V.sheet = null; render(); toast('Вы в списке ожидания'); }
    else if (a === 'hideinstall') { S.hideInstall = 1; save(); render(); }
    else if (a === 'follow') {
      S.follow[d.id] = !S.follow[d.id]; save();
      if (S.follow[d.id]) sb.from('follows').insert(U.user ? { app_id: d.id, device_id: devId(), user_id: U.user.id } : { app_id: d.id, device_id: S.dev }).then(function () {});
      else sb.rpc('unfollow', { p_app: d.id, p_device: devId() }).then(function () {});
      var nm = app(d.id).name; render();
      toast(S.follow[d.id] ? 'Следим за ' + nm : 'Больше не следим за ' + nm);
      if (S.follow[d.id] && !S.notif && !U.user) { V.sheet = 'notif'; render(); }
    }
    else if (a === 'notifon') {
      if (!('Notification' in window)) { toast(standalone ? 'Уведомления недоступны' : 'Сначала добавьте на экран «Домой»'); return; }
      Notification.requestPermission().then(function (p) {
        if (p === 'granted') { S.notif = 1; save(); V.sheet = null; render(); toast('Уведомления включены'); notify('Где скачать', 'Готово! Сообщим, когда ссылки изменятся.'); }
        else toast('Разрешите уведомления в настройках');
      });
    }
    else if (a === 'testnotif') { notify('Где скачать', 'Так будут выглядеть уведомления.'); toast('Отправлено'); }
    else if (a === 'share') {
      var sa = app(V.id), url = location.origin + '/';
      if (navigator.share) navigator.share({ title: 'Где скачать ' + sa.name, text: 'Как установить ' + sa.name + ' на iPhone', url: url }).catch(function () {});
      else { try { navigator.clipboard.writeText(url); toast('Ссылка скопирована'); } catch (x) {} }
    }
    else if (a === 'pop') { V.q = d.v; render(); }
    else if (a === 'focus') { var q = document.getElementById('q'); if (q) q.focus(); }
  });

  try { var c = JSON.parse(localStorage.getItem(CKEY)); if (c) apply(c); } catch (e) {}
  sb.auth.getSession().then(function (r) { var s = r.data && r.data.session; if (s) setUser(s.user); }).catch(function () {});
  render();
  load().catch(function () { if (!D.ready) { D.ready = true; render(); } toast('Нет связи с сервером'); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') load().catch(function () {}); });
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
})();
