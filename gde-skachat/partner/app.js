(function () {
  var ICON = {
    chev: '<svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    globe: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3 3 3 15 0 18"/><path d="M12 3c-3 3-3 15 0 18"/></svg>',
    link: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',
    down: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/></svg>',
    bell: '<svg width="17" height="17" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 2a6 6 0 0 0-6 6c0 7-3 8-3 9h18c0-1-3-2-3-9a6 6 0 0 0-6-6z"/><path d="M10 19a2 2 0 0 0 4 0z"/></svg>',
    plus: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34C759" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    tApps: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>',
    tStats: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="4" y="12" width="4" height="8" rx="1"/><rect x="10" y="7" width="4" height="13" rx="1"/><rect x="16" y="3" width="4" height="17" rx="1"/></svg>',
    tPlan: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z"/></svg>',
    tSearch: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/></svg>',
    sm: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1C1C1E" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/></svg>',
    mic: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/></svg>',
    img: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    eye: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    tVit: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 10v4a1 1 0 0 0 1 1h2l5 4V5L6 9H4a1 1 0 0 0-1 1z"/><path d="M15 8.5a4.5 4.5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M18 5.5a8.5 8.5 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    tMe: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.5"/><path d="M3.5 21c1.5-4.5 4.8-6.5 8.5-6.5s7 2 8.5 6.5z"/></svg>'
  };
  var STATUS = {
    pub: { t: 'Опубликовано', c: '#34C759' },
    review: { t: 'На проверке', c: '#FF9500' },
    draft: { t: 'Черновик', c: '#8E8E93' }
  };
  var CATS = ['Финансы', 'Общение', 'Покупки', 'Госсервисы', 'Транспорт', 'Развлечения', 'Другое'];
  var COLORS = ['#34C759', '#5856D6', '#FF9500', '#FF2D55', '#0A84FF', '#AF52DE'];

  var SB_URL = 'https://tfakhjzwxsvbcfuiqhrg.supabase.co';
  var SB_KEY = 'sb_publishable_7l563GFjobOZUWgx_ABTbw_E9lm4M3J';
  var sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

  var S = { user: null, profile: { company: '', email: '', tg: '', plan: 'free', is_admin: false }, apps: [], queue: [], plan: 'free', ready: false };
  var V = { tab: 'apps', screen: 'apps', appId: null, sheet: null, draft: null, statApp: null, toast: '', mode: 'login', busy: false };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function app(id) { return S.apps.filter(function (a) { return a.id === id; })[0] || S.queue.filter(function (a) { return a.id === id; })[0]; }
  function appIcon(a, size) { if (a.icon) return '<img class="appico" src="' + esc(a.icon) + '" alt="" style="width:' + size + 'px;height:' + size + 'px;border-radius:' + Math.round(size * 0.225) + 'px;object-fit:cover;border:.5px solid rgba(0,0,0,.1)">'; return '<div class="appico" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.42) + 'px;border-radius:' + Math.round(size * 0.225) + 'px;background:linear-gradient(180deg,' + a.color + ',' + a.color + 'cc)">' + esc((a.name || '?').charAt(0).toUpperCase()) + '</div>'; }
  function badge(st) { var s = STATUS[st] || STATUS.draft; return '<span class="badge"><span class="dot" style="background:' + s.c + '"></span>' + s.t + '</span>'; }
  function nav(backLabel, backTo, right) { return '<div class="nav"><button class="gbtn glass" data-a="go" data-to="' + backTo + '" aria-label="' + esc(backLabel) + '">' + ICON.back + '</button>' + (right || '<span></span>') + '</div>'; }
  function initial() { var n = (S.profile.company || S.profile.email || '').replace(/ООО|ИП|АО|[«»"]/g, '').trim(); return esc((n || '?').charAt(0).toUpperCase()); }
  function hdr(title, sub, extra) { return '<div class="hdr"><div style="min-width:0">' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '<h1 class="title">' + title + '</h1></div><div class="hdr-r">' + (extra || '') + '<button class="ava" data-a="go" data-to="me" aria-label="Профиль">' + initial() + '</button></div></div>'; }
  var toastT;
  function toast(t) { V.toast = t; render(); clearTimeout(toastT); toastT = setTimeout(function () { V.toast = ''; render(); }, 2600); }
  function fail(e) { console.error(e); toast('Ошибка: ' + ((e && e.message) || 'нет связи')); }
  var MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  function dstr(iso) { var d = new Date(iso), n = new Date(); if (d.toDateString() === n.toDateString()) return 'сегодня'; return d.getDate() + ' ' + MON[d.getMonth()]; }
  function hostOf(u) { try { return new URL(u).hostname.replace(/^web\.|^www\.|^m\./, ''); } catch (e) { return ''; } }

  /* ---------- data ---------- */
  function mapApp(r) {
    return { id: r.id, owner: r.owner, name: r.name, cat: r.cat, desc: r.descr, status: r.status, color: r.color, domain: r.domain, verified: r.verified, code: r.verify_code,
      web: r.web, appstore: r.appstore, ipa: false, icon: r.icon_url, shots: r.shots || [],
      info: { full: r.full_desc, whatsnew: r.whatsnew, version: r.version, size: r.size, age: r.age, langs: r.langs },
      history: (r.app_history || []).sort(function (a, b) { return b.id - a.id; }).map(function (h) { return { d: dstr(h.created_at), t: h.t, n: h.notified }; }),
      views: [0, 0, 0, 0, 0, 0, 0], clicks: { web: 0, as: 0, ark: 0 }, followers: 0 };
  }
  function load() {
    var uid = S.user.id;
    return Promise.all([
      sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
      sb.from('apps').select('*, app_history(id,t,notified,created_at)').eq('owner', uid).order('created_at', { ascending: false }),
      sb.rpc('my_app_stats')
    ]).then(function (r) {
      if (r[0].error) throw r[0].error; if (r[1].error) throw r[1].error;
      var p = r[0].data || {}; S.profile = { company: p.company || '', email: p.email || S.user.email, tg: p.tg || '', is_admin: !!p.is_admin }; S.plan = p.plan || 'free';
      S.apps = (r[1].data || []).map(mapApp);
      (r[2].data || []).forEach(function (s) {
        var a = app(s.app_id); if (!a) return;
        a.followers = Number(s.followers) || 0; a.views = (s.views7 || []).map(Number);
        var t = Number(s.web) + Number(s.appstore) + Number(s.ark);
        a.clicks = t ? { web: Math.round(s.web / t * 100), as: Math.round(s.appstore / t * 100), ark: Math.round(s.ark / t * 100) } : { web: 0, as: 0, ark: 0 };
      });
      if (!S.profile.is_admin) return;
      return sb.from('apps').select('*, app_history(id,t,notified,created_at)').eq('status', 'review').neq('owner', uid).order('updated_at').then(function (q) { S.queue = (q.data || []).map(mapApp); });
    });
  }
  function upd(id, fields) { return sb.from('apps').update(fields).eq('id', id).then(function (r) { if (r.error) throw r.error; }); }
  function hist(id, t, n) { return sb.from('app_history').insert({ app_id: id, t: t, notified: !!n }).then(function (r) { if (r.error) throw r.error; }); }
  function refresh(msg) { return load().then(function () { render(); if (msg) toast(msg); }); }
  var timers = {};
  function later(key, fn) { clearTimeout(timers[key]); timers[key] = setTimeout(fn, 700); }

  /* ---------- screens ---------- */
  function scLoading() { return '<div class="login"><div style="text-align:center;color:#6C6C70">Загрузка…</div></div>'; }
  function scLogin() {
    var up = V.mode === 'signup';
    return '<div class="login">' +
      '<div style="display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center">' +
      '<img src="/icon-180.png" width="84" height="84" alt="" style="border-radius:19px">' +
      '<h1 class="title" style="font-size:30px">Ковчег Партнёр</h1>' +
      '<p style="margin:0;color:#6C6C70;font-size:17px;line-height:1.4">Кабинет разработчика: публикуйте приложения и сообщайте пользователям о новых ссылках.</p></div>' +
      '<div class="seg" style="grid-template-columns:1fr 1fr"><button class="' + (up ? '' : 'on') + '" data-a="mode" data-m="login">Вход</button><button class="' + (up ? 'on' : '') + '" data-a="mode" data-m="signup">Регистрация</button></div>' +
      '<div class="group">' + (up ? '<div class="field"><label for="co">Компания или имя</label><input id="co" placeholder="ООО «Компания»" autocomplete="organization"></div>' : '') +
      '<div class="field"><label for="em">Эл. почта</label><input id="em" type="email" placeholder="dev@company.ru" autocomplete="email"></div>' +
      '<div class="field"><label for="pw">Пароль' + (up ? ' (от 8 символов)' : '') + '</label><input id="pw" type="password" autocomplete="' + (up ? 'new-password' : 'current-password') + '"></div></div>' +
      '<button class="btn blue" data-a="auth"' + (V.busy ? ' disabled' : '') + '>' + (V.busy ? 'Подождите…' : (up ? 'Создать аккаунт' : 'Войти')) + '</button></div>';
  }

  function scApps() {
    var rows = S.apps.map(function (a) {
      return '<button class="row" data-a="open" data-id="' + a.id + '">' + appIcon(a, 52) +
        '<span class="row-in"><span class="row-t"><b>' + esc(a.name) + '</b>' + badge(a.status) + '</span>' + ICON.chev + '</span></button>';
    }).join('');
    var pub = S.apps.filter(function (a) { return a.status === 'pub'; });
    var views = sum(pub.map(function (a) { return sum(a.views); }));
    var fol = sum(pub.map(function (a) { return a.followers; }));
    var queue = S.profile.is_admin ? '<div class="sec"><div class="sec-h">Модерация · ' + S.queue.length + '</div><div class="group">' +
      (S.queue.length ? S.queue.map(function (a) { return '<button class="row" data-a="open" data-id="' + a.id + '">' + appIcon(a, 44) + '<span class="row-in"><span class="row-t"><b>' + esc(a.name) + '</b><small>' + esc(a.domain) + (a.verified ? ' · домен подтверждён' : ' · домен не подтверждён') + '</small></span>' + ICON.chev + '</span></button>'; }).join('')
        : '<div class="row" style="cursor:default"><span class="row-in"><span class="row-t"><small>Нет заявок</small></span></span></div>') + '</div></div>' : '';
    return '<div class="page">' +
      hdr('Приложения', S.profile.company || S.profile.email, '<button class="gbtn glass" data-a="add" aria-label="Добавить приложение">' + ICON.plus + '</button>') +
      '<div class="stats"><div class="stat"><span>Просмотры</span><b>' + fmt(views) + '</b></div><div class="stat"><span>Подписчики</span><b>' + fmt(fol) + '</b></div><div class="stat"><span>Активно</span><b>' + pub.length + '/' + S.apps.length + '</b></div></div>' +
      queue +
      (S.apps.length ? '<div class="sec"><div class="sec-h">Ваши приложения</div><div class="group">' + rows + '</div>' +
      '<div class="sec-f">Опубликованные приложения видят все пользователи каталога «Где скачать».</div></div>' : '<div class="demo" style="background:#EAF3FF;color:#003A80">У вас пока нет приложений. Добавьте первое — это займёт пару минут.</div>') +
      '<button class="btn blue" data-a="add">Добавить приложение</button></div>';
  }

  function linkRow(kind, a) {
    var cfg = {
      web: { ic: ICON.globe, bg: '#FF9500', t: 'Веб-версия', v: a.web },
      as: { ic: ICON.link, bg: '#007AFF', t: 'Ссылка App Store', v: a.appstore },
      ipa: { ic: ICON.down, bg: '#34C759', t: 'Установка через Ковчег', v: S.plan === 'pro' ? 'Скоро' : 'Доступно в тарифе Pro' }
    }[kind];
    return '<button class="row" data-a="editlink" data-k="' + kind + '"><span class="ico" style="background:' + cfg.bg + '">' + cfg.ic + '</span>' +
      '<span class="row-in"><span class="row-t"><b>' + cfg.t + '</b><small>' + esc(cfg.v || 'Не указано') + '</small></span>' + ICON.chev + '</span></button>';
  }

  function scApp() {
    var a = app(V.appId); if (!a) { V.screen = 'apps'; return scApps(); }
    var mine = a.owner === S.user.id;
    var hist = a.history.length ? a.history.map(function (h) {
      return '<div class="row" style="cursor:default"><span class="row-in"><span class="row-t"><b style="font-size:15px">' + esc(h.t) + '</b>' + (h.n ? '<small>Подписчики уведомлены</small>' : '') + '</span><span class="val" style="font-size:15px">' + esc(h.d) + '</span></span></div>';
    }).join('') : '<div class="row" style="cursor:default"><span class="row-in"><span class="row-t"><small>Пока нет изменений</small></span></span></div>';
    var action;
    if (!mine) action = '<button class="btn blue" data-a="approve">Одобрить и опубликовать</button><button class="btn red" data-a="reject">Отклонить</button>';
    else if (!a.verified) action = '<button class="btn blue" data-a="go" data-to="verify">Подтвердить домен</button>';
    else action = a.status === 'draft' ? '<button class="btn blue" data-a="submit">Отправить на проверку</button>' :
      a.status === 'pub' ? '<button class="btn red" data-a="unpub">Снять с публикации</button>' :
      '<div class="demo">Приложение на проверке. Обычно это занимает до 24 часов.</div>';
    var adminPub = mine && S.profile.is_admin && a.status !== 'pub' ? '<button class="btn plain" data-a="approve">Опубликовать (админ)</button>' : '';
    return '<div class="page">' + nav('Приложения', 'apps') +
      '<div style="display:flex;gap:16px;align-items:center">' + appIcon(a, 88) +
      '<div style="display:flex;flex-direction:column;gap:4px;min-width:0"><h1 style="margin:0;font-size:24px">' + esc(a.name) + '</h1><span style="color:#6C6C70;font-size:15px">' + esc(a.cat) + (a.domain ? ' · ' + esc(a.domain) : '') + (a.verified ? ' ✓' : '') + '</span>' + badge(a.status) + '</div></div>' +
      '<div class="stats"><div class="stat"><span>Просмотры</span><b>' + fmt(sum(a.views)) + '</b></div><div class="stat"><span>Подписчики</span><b>' + fmt(a.followers) + '</b></div><div class="stat"><span>Сегодня</span><b>' + fmt(a.views[6] || 0) + '</b></div></div>' +
      '<div class="sec"><div class="sec-h">Страница в каталоге</div><div class="group">' +
      (mine ? '<button class="row" data-a="go" data-to="page"><span class="ico" style="background:#AF52DE">' + ICON.img + '</span><span class="row-in"><span class="row-t"><b>Иконка, скриншоты, описание</b><small>' + pageSummary(a) + '</small></span>' + ICON.chev + '</span></button>' : '') +
      '<button class="row" data-a="go" data-to="preview"><span class="ico" style="background:#5856D6">' + ICON.eye + '</span><span class="row-in"><span class="row-t"><b>Предпросмотр</b><small>Как страницу видят пользователи</small></span>' + ICON.chev + '</span></button></div></div>' +
      (mine ? '<div class="sec"><div class="sec-h">Способы установки</div><div class="group">' + linkRow('web', a) + linkRow('as', a) + linkRow('ipa', a) + '</div>' +
      '<div class="sec-f">Если приложение удалят из App Store, обновите ссылку здесь. Все подписчики получат уведомление.</div></div>' : '<div class="sec"><div class="sec-h">Ссылки</div><div class="group txt">' + esc(a.web) + (a.appstore ? '<br>' + esc(a.appstore) : '') + '</div></div>') +
      '<div class="sec"><div class="sec-h">История изменений</div><div class="group">' + hist + '</div></div>' + action + adminPub +
      (mine ? '<button class="btn plain" style="color:#FF3B30" data-a="delapp">Удалить приложение</button>' : '') + '</div>';
  }

  function pageSummary(a) {
    var n = (a.shots || []).length, i = a.info || {};
    return (a.icon ? 'Иконка' : 'Нет иконки') + ' · ' + n + ' из 5 скриншотов · ' + (i.full ? 'описание есть' : 'нет описания');
  }

  function scPage() {
    var a = app(V.appId); if (!a) { V.screen = 'apps'; return scApps(); }
    var i = a.info || {}, shots = a.shots || [];
    var ages = ['0+', '6+', '12+', '16+', '18+'].map(function (x) { return '<option' + ((i.age || '12+') === x ? ' selected' : '') + '>' + x + '</option>'; }).join('');
    return '<div class="page">' + nav('Назад', 'app') +
      '<h1 class="title" style="font-size:28px">Страница в каталоге</h1>' +
      '<div class="sec"><div class="sec-h">Иконка</div><div class="group" style="padding:14px;display:flex;align-items:center;gap:16px">' + appIcon(a, 72) +
      '<div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start"><label for="iconfile" class="pill soft" style="display:inline-flex;align-items:center">' + (V.busy ? 'Загрузка…' : (a.icon ? 'Заменить иконку' : 'Загрузить иконку')) + '</label>' +
      '<span style="font-size:13px;color:#6C6C70">Квадрат от 512×512, без прозрачности</span></div><input id="iconfile" type="file" accept="image/*" hidden></div></div>' +
      '<div class="sec"><div class="sec-h">Скриншоты · ' + shots.length + ' из 5</div><div class="shots">' +
      shots.map(function (s, k) { return '<div class="shot"><img src="' + esc(s) + '" alt="Скриншот ' + (k + 1) + '"><button class="x" data-a="delshot" data-i="' + k + '" aria-label="Удалить скриншот">×</button></div>'; }).join('') +
      (shots.length < 5 ? '<label for="shotfile" class="addshot">' + ICON.plus + '<span>' + (V.busy ? '…' : 'Добавить') + '</span></label>' : '') +
      '</div><input id="shotfile" type="file" accept="image/*" multiple hidden><div class="sec-f">Вертикальные скриншоты с iPhone. Первые два видны в результатах поиска.</div></div>' +
      '<div class="sec"><div class="sec-h">Описание</div><div class="group">' +
      '<div class="field"><label for="e-desc">Короткое описание</label><input id="e-desc" data-e="desc" value="' + esc(a.desc) + '" placeholder="Одна строка для каталога"></div>' +
      '<div class="field"><label for="e-full">Полное описание</label><textarea id="e-full" data-e="full" rows="5" placeholder="Расскажите, что умеет приложение">' + esc(i.full) + '</textarea></div>' +
      '<div class="field"><label for="e-new">Что нового</label><textarea id="e-new" data-e="whatsnew" rows="3" placeholder="Изменения в последней версии">' + esc(i.whatsnew) + '</textarea></div></div></div>' +
      '<div class="sec"><div class="sec-h">Информация</div><div class="group">' +
      '<div class="field"><label for="e-ver">Версия</label><input id="e-ver" data-e="version" value="' + esc(i.version) + '" placeholder="1.0.0"></div>' +
      '<div class="field"><label for="e-size">Размер</label><input id="e-size" data-e="size" value="' + esc(i.size) + '" placeholder="120 МБ"></div>' +
      '<div class="field"><label for="e-age">Возрастное ограничение</label><select id="e-age" data-e="age">' + ages + '</select></div>' +
      '<div class="field"><label for="e-lang">Языки</label><input id="e-lang" data-e="langs" value="' + esc(i.langs) + '" placeholder="Русский, English"></div></div>' +
      '<div class="sec-f">Изменения сохраняются автоматически.</div></div>' +
      '<button class="btn blue" data-a="go" data-to="preview">Предпросмотр страницы</button></div>';
  }

  function scPreview() {
    var a = app(V.appId); if (!a) { V.screen = 'apps'; return scApps(); }
    var i = a.info || {}, shots = a.shots || [];
    var L = (i.langs || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var cells = [['Возраст', i.age || '12+'], ['Размер', i.size || '—'], ['Версия', i.version || '—'], ['Языки', L.length ? L[0].slice(0, 2).toUpperCase() + (L.length > 1 ? ' +' + (L.length - 1) : '') : '—']];
    return '<div class="page">' + nav('Назад', a.owner === S.user.id ? 'page' : 'app', '<span class="badge glass" style="padding:6px 12px;border-radius:99px">Так видят пользователи</span>') +
      '<div style="display:flex;gap:16px;align-items:center">' + appIcon(a, 104) +
      '<div style="display:flex;flex-direction:column;gap:6px;min-width:0"><h1 style="margin:0;font-size:24px">' + esc(a.name) + '</h1><span style="color:#6C6C70;font-size:15px">' + esc(a.desc || a.cat) + '</span>' +
      '<button class="pill blue" style="align-self:flex-start;margin-top:4px">Открыть</button></div></div>' +
      '<div class="stats info4">' + cells.map(function (c) { return '<div class="stat"><span>' + c[0] + '</span><b style="font-size:17px">' + esc(c[1]) + '</b></div>'; }).join('') + '</div>' +
      (shots.length ? '<div class="shots">' + shots.map(function (s) { return '<div class="shot"><img src="' + esc(s) + '" alt=""></div>'; }).join('') + '</div>' : '<div class="demo">Скриншоты пока не добавлены.</div>') +
      (i.whatsnew ? '<div class="sec"><div class="sec-h">Что нового' + (i.version ? ' · версия ' + esc(i.version) : '') + '</div><div class="group txt">' + esc(i.whatsnew) + '</div></div>' : '') +
      '<div class="sec"><div class="sec-h">Описание</div><div class="group txt">' + esc(i.full || 'Описание пока не заполнено.') + '</div></div></div>';
  }

  function readImg(file, cb) {
    var r = new FileReader();
    r.onload = function () { var im = new Image(); im.onload = function () { cb(im); }; im.onerror = function () { V.busy = false; toast('Не удалось открыть изображение'); }; im.src = r.result; };
    r.readAsDataURL(file);
  }
  function canvasBlob(c, q) { return new Promise(function (res) { c.toBlob(function (b) { res(b); }, 'image/jpeg', q); }); }
  function toIcon(im) {
    var c = document.createElement('canvas'); c.width = c.height = 512;
    var k = Math.min(im.width, im.height), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
    g.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, 512, 512);
    return canvasBlob(c, 0.88);
  }
  function toShot(im) {
    var h = Math.min(1200, im.height), w = Math.round(im.width * h / im.height), c = document.createElement('canvas');
    c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h);
    return canvasBlob(c, 0.8);
  }
  function putImg(appId, kind, blob) {
    var path = S.user.id + '/' + appId + '/' + kind + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '.jpg';
    return sb.storage.from('app-media').upload(path, blob, { contentType: 'image/jpeg', upsert: false }).then(function (r) {
      if (r.error) throw r.error;
      return sb.storage.from('app-media').getPublicUrl(path).data.publicUrl;
    });
  }
  function rmImg(url) {
    var m = String(url || '').split('/app-media/')[1]; if (!m) return Promise.resolve();
    return sb.storage.from('app-media').remove([decodeURIComponent(m)]);
  }

  function scAdd() {
    var d = V.draft;
    var opts = CATS.map(function (c) { return '<option' + (d.cat === c ? ' selected' : '') + '>' + c + '</option>'; }).join('');
    var ok = d.name.trim() && /^https:\/\/[^\s/]+\.[^\s]+/.test(d.web.trim());
    return '<div class="page">' + nav('Отмена', 'apps') +
      '<h1 class="title" style="font-size:28px">Новое приложение</h1>' +
      '<div class="sec"><div class="sec-h">Основное</div><div class="group">' +
      '<div class="field"><label for="f-name">Название</label><input id="f-name" data-f="name" value="' + esc(d.name) + '" placeholder="Например, Мой Банк" maxlength="60"></div>' +
      '<div class="field"><label for="f-cat">Категория</label><select id="f-cat" data-f="cat">' + opts + '</select></div>' +
      '<div class="field"><label for="f-desc">Короткое описание</label><textarea id="f-desc" data-f="desc" rows="2" placeholder="Одна строка для каталога">' + esc(d.desc) + '</textarea></div></div></div>' +
      '<div class="sec"><div class="sec-h">Ссылки</div><div class="group">' +
      '<div class="field"><label for="f-web">Адрес веб-версии</label><input id="f-web" data-f="web" type="url" inputmode="url" value="' + esc(d.web) + '" placeholder="https://web.company.ru"></div>' +
      '<div class="field"><label for="f-as">Ссылка App Store (необязательно)</label><input id="f-as" data-f="appstore" type="url" inputmode="url" value="' + esc(d.appstore) + '" placeholder="https://apps.apple.com/…"></div></div>' +
      '<div class="sec-f">Принимаем только ссылки на ваш собственный домен. На следующем шаге вы подтвердите, что владеете им.</div></div>' +
      '<button class="btn blue" data-a="create"' + (ok && !V.busy ? '' : ' disabled') + '>Далее: подтвердить домен</button></div>';
  }

  function scVerify() {
    var a = app(V.appId); if (!a) { V.screen = 'apps'; return scApps(); }
    var code = 'kovcheg-verify=' + a.code;
    return '<div class="page">' + nav('Назад', 'app') +
      '<h1 class="title" style="font-size:28px">Подтвердите домен</h1>' +
      '<p style="margin:0;font-size:17px;line-height:1.45;color:#3A3A3C">Добавьте TXT-запись в DNS домена <b>' + esc(a.domain) + '</b>. Так мы убедимся, что сайт принадлежит вам, и никто не опубликует фальшивую ссылку от вашего имени.</p>' +
      '<div class="sec"><div class="sec-h">TXT-запись</div><div class="group" style="padding:14px;display:flex;flex-direction:column;gap:10px">' +
      '<div style="font-size:13px;color:#6C6C70">Имя: <b style="color:#000">@</b> · Тип: <b style="color:#000">TXT</b></div>' +
      '<div class="code">' + esc(code) + '</div>' +
      '<button class="pill soft" data-a="copy" data-v="' + esc(code) + '" style="align-self:flex-start">Скопировать</button></div>' +
      '<div class="sec-f">Изменения DNS могут появиться не сразу — от нескольких минут до суток. Приложение сохранено как черновик, вернуться к проверке можно в любой момент.</div></div>' +
      '<button class="btn blue" data-a="verify"' + (V.busy ? ' disabled' : '') + '>' + (V.busy ? 'Проверяем…' : 'Проверить') + '</button>' +
      '<button class="btn plain" data-a="go" data-to="app">Позже</button></div>';
  }

  function scStats() {
    var pub = S.apps.filter(function (a) { return a.status === 'pub'; });
    if (!pub.length) return '<div class="page">' + hdr('Статистика') + '<div class="demo">Статистика появится после публикации первого приложения.</div></div>';
    if (!app(V.statApp) || app(V.statApp).status !== 'pub') V.statApp = pub[0].id;
    var a = app(V.statApp); var max = Math.max.apply(null, a.views.concat([1]));
    var DN = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'], today = new Date().getDay();
    var bars = a.views.map(function (v, i) { return '<div class="bar"><i style="height:' + Math.max(2, Math.round(v / max * 100)) + '%;' + (i === 6 ? '' : 'opacity:.55') + '" title="' + v + '"></i><span>' + DN[(today - 6 + i + 7) % 7] + '</span></div>'; }).join('');
    var seg = pub.length > 1 ? '<div class="seg" style="grid-template-columns:repeat(' + pub.length + ',minmax(0,1fr))">' + pub.map(function (p) { return '<button class="' + (p.id === a.id ? 'on' : '') + '" data-a="statapp" data-id="' + p.id + '">' + esc(p.name) + '</button>'; }).join('') + '</div>' : '';
    var c = a.clicks, any = c.web + c.as + c.ark;
    var leg = [['Веб-версия', c.web, '#FF9500'], ['App Store', c.as, '#007AFF'], ['Через Ковчег', c.ark, '#34C759']];
    return '<div class="page">' + hdr('Статистика') + seg +
      '<div class="stats"><div class="stat"><span>Просмотры</span><b>' + fmt(sum(a.views)) + '</b></div><div class="stat"><span>Подписчики</span><b>' + fmt(a.followers) + '</b></div><div class="stat"><span>Сегодня</span><b>' + fmt(a.views[6] || 0) + '</b></div></div>' +
      '<div class="sec"><div class="sec-h">Просмотры за 7 дней</div><div class="group"><div class="bars">' + bars + '</div></div></div>' +
      '<div class="sec"><div class="sec-h">Как устанавливают</div><div class="group" style="padding-top:12px">' + (any ? '<div class="split">' + leg.map(function (l) { return '<span style="width:' + l[1] + '%;background:' + l[2] + '"></span>'; }).join('') + '</div>' : '') +
      leg.map(function (l) { return '<div class="row" style="cursor:default"><span class="dot" style="background:' + l[2] + ';width:10px;height:10px"></span><span class="row-in"><span class="row-t"><b style="font-size:15px">' + l[0] + '</b></span><span class="val" style="font-size:15px">' + l[1] + '%</span></span></div>'; }).join('') + '</div>' +
      '<div class="sec-f">' + (any ? 'Доля переходов за всё время.' : 'Переходов пока нет.') + '</div></div></div>';
  }

  function results() {
    var q = (V.q || '').trim().toLowerCase();
    var list = S.apps.filter(function (a) { return !q || (a.name + ' ' + a.cat + ' ' + a.domain).toLowerCase().indexOf(q) >= 0; });
    if (!list.length) return '<div class="sec-f" style="text-align:center;padding:24px 16px">Ничего не найдено</div>';
    return '<div class="sec"><div class="sec-h">' + (q ? 'Результаты' : 'Все приложения') + '</div><div class="group">' + list.map(function (a) {
      return '<button class="row" data-a="open" data-id="' + a.id + '">' + appIcon(a, 44) + '<span class="row-in"><span class="row-t"><b>' + esc(a.name) + '</b><small>' + esc(a.cat) + (a.domain ? ' · ' + esc(a.domain) : '') + '</small></span>' + ICON.chev + '</span></button>';
    }).join('') + '</div></div>';
  }
  function scSearch() {
    return '<div class="page">' + hdr('Поиск') +
      '<label class="search" for="sq">' + ICON.sm + '<input id="sq" type="search" data-s="1" value="' + esc(V.q || '') + '" placeholder="Приложения, домены, категории" aria-label="Поиск" enterkeyhint="search"><button class="mic" type="button" data-a="focus" aria-label="Диктовка">' + ICON.mic + '</button></label>' +
      '<div id="results">' + results() + '</div></div>';
  }

  function li(t) { return '<li>' + ICON.check + '<span>' + t + '</span></li>'; }
  function scPlan() {
    var pro = S.plan === 'pro';
    return '<div class="page">' + hdr('Тариф') +
      '<div class="plan' + (pro ? '' : ' pro') + '"><div style="display:flex;justify-content:space-between;align-items:baseline"><h3>Бесплатно</h3>' + (pro ? '' : '<span class="badge" style="color:#007AFF;font-weight:600">Текущий</span>') + '</div>' +
      '<ul>' + li('Страница приложения в каталоге') + li('Веб-версия и ссылка App Store') + li('Базовая статистика') + '</ul></div>' +
      '<div class="plan' + (pro ? ' pro' : '') + '"><div style="display:flex;justify-content:space-between;align-items:baseline"><h3>Pro</h3><span style="font-size:17px;font-weight:700">[цена] ₽/мес</span></div>' +
      '<ul>' + li('Уведомления всем подписчикам при смене ссылки') + li('Установка IPA через магазин Ковчег') + li('Место в топе каталога') + li('Подробная статистика') + li('Поддержка в Telegram') + '</ul>' +
      (pro ? '<div class="badge" style="color:#34C759;font-weight:600">Подключено</div>' :
        '<div style="display:flex;flex-direction:column;gap:8px;margin-top:4px"><button class="btn blue" data-a="buy">Оплатить картой Мир / СБП</button><button class="btn plain" style="background:#F2F2F7" data-a="buy">Оплатить USDT</button></div>') +
      '</div><div class="sec-f">Оплата подключается. Пока тариф Pro включает администратор.</div></div>';
  }

  function scMe() {
    var p = S.profile;
    function f(id, label, k, type, ro) { return '<div class="field"><label for="' + id + '">' + label + '</label><input id="' + id + '"' + (ro ? ' readonly style="color:#8E8E93"' : ' data-p="' + k + '"') + ' type="' + (type || 'text') + '" value="' + esc(p[k]) + '"></div>'; }
    return '<div class="page">' + nav('Назад', V.tab) + '<h1 class="title">Профиль</h1>' +
      '<div class="sec"><div class="sec-h">Разработчик</div><div class="group">' + f('p-co', 'Компания или имя', 'company') + f('p-em', 'Эл. почта', 'email', 'email', true) + f('p-tg', 'Telegram', 'tg') + '</div>' +
      '<div class="sec-f">Изменения сохраняются автоматически.</div></div>' +
      '<button class="btn red" data-a="logout">Выйти</button>' +
      '<div class="sec-f" style="text-align:center">Ковчег Партнёр · бета' + (p.is_admin ? ' · администратор' : '') + '</div></div>';
  }

  function sheet() {
    if (V.sheet && V.sheet.charAt(0) === 'x' && window.KPX) return KPX.sheet();
    var a = app(V.appId); var k = V.sheet; if (!a || !k) return '';
    if (k === 'ipa') {
      return '<div class="sheet-bg"><div class="sheet" data-stop="1"><div class="grab"></div><h2 style="margin:0;font-size:22px">Установка через Ковчег</h2>' +
        '<p style="margin:0;font-size:17px;line-height:1.45;color:#3A3A3C">Скоро вы сможете загрузить IPA, и пользователи установят полную версию приложения через магазин Ковчег, даже если его нет в App Store.</p>' +
        (S.plan === 'pro' ? '' : '<button class="btn blue" data-a="toplan">Тариф Pro</button>') + '<button class="btn plain" data-a="close">Закрыть</button></div></div>';
    }
    var cur = k === 'web' ? a.web : a.appstore;
    var title = k === 'web' ? 'Веб-версия' : 'Ссылка App Store';
    var canNotify = a.status === 'pub';
    return '<div class="sheet-bg"><div class="sheet" data-stop="1"><div class="grab"></div><h2 style="margin:0;font-size:22px">' + title + '</h2>' +
      '<div class="group"><div class="field"><label for="nl">Новая ссылка</label><input id="nl" type="url" inputmode="url" value="' + esc(cur) + '" placeholder="https://…"></div></div>' +
      (k === 'web' ? '<div class="sec-f" style="padding:0">Если домен изменится, его нужно будет подтвердить заново.</div>' : '') +
      (canNotify ? '<div class="group"><div class="row" style="cursor:default"><span class="ico" style="background:#FF3B30">' + ICON.bell + '</span><span class="row-in"><span class="row-t"><b style="font-size:15px">Уведомить подписчиков</b><small>' + fmt(a.followers) + ' человек' + (S.plan === 'pro' ? '' : ' · только в Pro') + '</small></span><button class="switch' + (S.plan === 'pro' ? ' on' : '') + '" id="notify" data-a="sw"' + (S.plan === 'pro' ? '' : ' disabled') + ' aria-label="Уведомить подписчиков"></button></span></div></div>' : '') +
      '<button class="btn blue" data-a="savelink">Сохранить</button><button class="btn plain" data-a="close">Отмена</button></div></div>';
  }

  function tabbar() {
    var tabs = [['apps', 'Приложения', ICON.tApps], ['stats', 'Статистика', ICON.tStats], ['plan', 'Тариф', ICON.tPlan], ['search', 'Поиск', ICON.tSearch]];
    if (S.profile.is_admin && window.KPX) tabs.splice(1, 0, ['vit', 'Витрина', ICON.tVit]);
    return '<nav class="tabbar glass" aria-label="Разделы" style="grid-template-columns:repeat(' + tabs.length + ',minmax(0,1fr))">' + tabs.map(function (t) {
      return '<button class="tab' + (V.tab === t[0] ? ' on' : '') + '" data-a="tab" data-to="' + t[0] + '">' + t[2] + t[1] + '</button>';
    }).join('') + '</nav>';
  }

  function render() {
    var html;
    if (!S.ready) html = scLoading();
    else if (!S.user) html = scLogin();
    else {
      var map = { apps: scApps, app: scApp, page: scPage, preview: scPreview, add: scAdd, verify: scVerify, stats: scStats, plan: scPlan, me: scMe, search: scSearch };
      if (window.KPX) for (var sk in KPX.screens) map[sk] = KPX.screens[sk];
      html = (map[V.screen] || scApps)() + tabbar() + sheet();
    }
    if (V.toast) html += '<div class="toast" role="status">' + esc(V.toast) + '</div>';
    var y = window.scrollY, ae = document.activeElement, fid = ae && ae.id, ss = ae && ae.selectionStart;
    document.getElementById('app').innerHTML = html;
    window.scrollTo(0, y);
    if (fid) { var n = document.getElementById(fid); if (n && n !== document.activeElement && (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA')) { n.focus(); try { n.setSelectionRange(ss, ss); } catch (x) {} } }
  }
  function go(screen) { V.screen = screen; if (['apps', 'stats', 'plan', 'search', 'vit'].indexOf(screen) >= 0) V.tab = screen; window.scrollTo(0, 0); render(); }

  var EMAP = { desc: 'descr', full: 'full_desc', whatsnew: 'whatsnew', version: 'version', size: 'size', age: 'age', langs: 'langs' };
  function editField(t) {
    var ae = app(V.appId); if (!ae) return;
    var k = t.dataset.e; if (k === 'desc') ae.desc = t.value; else ae.info[k] = t.value;
    var f = {}; f[EMAP[k]] = t.value;
    later('e' + ae.id + k, function () { upd(ae.id, f).catch(fail); });
  }
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.dataset.f && V.draft) {
      V.draft[t.dataset.f] = t.value;
      var b = document.querySelector('[data-a="create"]');
      if (b) b.disabled = !(V.draft.name.trim() && /^https:\/\/[^\s/]+\.[^\s]+/.test(V.draft.web.trim()));
    }
    if (t.dataset.e) editField(t);
    if (t.dataset.p) {
      var k = t.dataset.p; S.profile[k] = t.value;
      later('p' + k, function () { var f = {}; f[k] = S.profile[k]; sb.from('profiles').update(f).eq('id', S.user.id).then(function (r) { if (r.error) fail(r.error); }); });
    }
    if (t.dataset.s) { V.q = t.value; var r = document.getElementById('results'); if (r) r.innerHTML = results(); }
    if (t.dataset.x && window.KPX) KPX.input(t);
  });

  document.addEventListener('change', function (e) {
    var t = e.target, ap = app(V.appId);
    if (window.KPX && KPX.change(t)) return;
    if (!ap) return;
    if (t.dataset.e && t.tagName === 'SELECT') editField(t);
    if (t.id === 'iconfile' && t.files && t.files[0]) {
      V.busy = true; render();
      var old = ap.icon;
      readImg(t.files[0], function (im) {
        toIcon(im).then(function (b) { return putImg(ap.id, 'icon', b); })
          .then(function (url) { return upd(ap.id, { icon_url: url }).then(function () { ap.icon = url; if (old) rmImg(old); }); })
          .then(function () { V.busy = false; render(); toast('Иконка обновлена'); })
          .catch(function (x) { V.busy = false; fail(x); });
      });
    }
    if (t.id === 'shotfile' && t.files) {
      var fs = [].slice.call(t.files, 0, 5 - ap.shots.length);
      if (!fs.length) { toast('Максимум 5 скриншотов'); return; }
      V.busy = true; render();
      Promise.all(fs.map(function (f) { return new Promise(function (res, rej) { readImg(f, function (im) { toShot(im).then(function (b) { return putImg(ap.id, 'shot', b); }).then(res, rej); }); }); }))
        .then(function (urls) { var all = ap.shots.concat(urls).slice(0, 5); return upd(ap.id, { shots: all }).then(function () { ap.shots = all; }); })
        .then(function () { V.busy = false; render(); toast(fs.length > 1 ? 'Скриншоты добавлены' : 'Скриншот добавлен'); })
        .catch(function (x) { V.busy = false; fail(x); });
    }
  });

  function doAuth() {
    var em = (document.getElementById('em') || {}).value || '', pw = (document.getElementById('pw') || {}).value || '', co = (document.getElementById('co') || {}).value || '';
    em = em.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { toast('Проверьте адрес почты'); return; }
    if (pw.length < (V.mode === 'signup' ? 8 : 1)) { toast(V.mode === 'signup' ? 'Пароль — от 8 символов' : 'Введите пароль'); return; }
    V.busy = true; render();
    var pre = V.mode === 'signup' ? fetch(SB_URL + '/functions/v1/signup', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ email: em, password: pw, company: co }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error === 'exists' ? 'Этот адрес уже зарегистрирован — войдите' : 'Не удалось создать аккаунт'); }); }) : Promise.resolve();
    pre.then(function () { return sb.auth.signInWithPassword({ email: em, password: pw }); })
      .then(function (r) { if (r.error) throw new Error(/invalid/i.test(r.error.message) ? 'Неверная почта или пароль' : r.error.message); S.user = r.data.user; return load(); })
      .then(function () { V.busy = false; go('apps'); })
      .catch(function (x) { V.busy = false; render(); toast(x.message); });
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-a]'); if (!el) return;
    var a = el.dataset.a, d = el.dataset, ap = app(V.appId);
    if (a === 'mode') { V.mode = d.m; render(); }
    else if (a === 'auth') { if (!V.busy) doAuth(); }
    else if (a === 'logout') { sb.auth.signOut().then(function () { S.user = null; S.apps = []; S.queue = []; V.screen = 'apps'; V.tab = 'apps'; render(); }); }
    else if (a === 'tab' || a === 'go') { V.sheet = null; if (d.to === 'vit' && window.KPX) KPX.open(); go(d.to); }
    else if (a === 'open') { V.appId = d.id; go('app'); }
    else if (a === 'add') { V.draft = { name: '', cat: CATS[0], desc: '', web: '', appstore: '' }; V.tab = 'apps'; go('add'); }
    else if (a === 'create') {
      if (el.disabled || V.busy) return;
      var dr = V.draft, host = hostOf(dr.web.trim());
      if (!host) { toast('Проверьте адрес веб-версии'); return; }
      if (dr.appstore.trim() && !/^https:\/\//.test(dr.appstore.trim())) { toast('Ссылка App Store должна начинаться с https://'); return; }
      V.busy = true; render();
      var code = Array.from(crypto.getRandomValues(new Uint8Array(8))).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      sb.from('apps').insert({ owner: S.user.id, name: dr.name.trim(), cat: dr.cat, descr: dr.desc.trim(), status: 'draft', color: COLORS[S.apps.length % COLORS.length], domain: host, verify_code: code, web: dr.web.trim(), appstore: dr.appstore.trim() }).select('id').single()
        .then(function (r) { if (r.error) throw r.error; V.appId = r.data.id; return hist(r.data.id, 'Создано').then(load); })
        .then(function () { V.busy = false; V.draft = null; go('verify'); })
        .catch(function (x) { V.busy = false; fail(x); });
    }
    else if (a === 'copy') { try { navigator.clipboard.writeText(d.v); } catch (x) {} toast('Скопировано'); }
    else if (a === 'verify') {
      if (V.busy) return; V.busy = true; render();
      sb.functions.invoke('verify-domain', { body: { app_id: V.appId } })
        .then(function (r) { if (r.error) throw r.error; V.busy = false; if (r.data && r.data.ok) return load().then(function () { go('app'); toast('Домен подтверждён · отправлено на проверку'); }); render(); toast(r.data && r.data.found ? 'Запись не совпадает. Проверьте текст' : 'TXT-запись пока не найдена'); })
        .catch(function (x) { V.busy = false; fail(x); });
    }
    else if (a === 'editlink') { V.sheet = d.k; render(); }
    else if (a === 'close') { V.sheet = null; render(); }
    else if (a === 'sw') { if (!el.disabled) el.classList.toggle('on'); }
    else if (a === 'savelink') {
      var inp = document.getElementById('nl'), val = inp ? inp.value.trim() : '';
      if (val && !/^https:\/\/[^\s/]+\.[^\s]+/.test(val)) { toast('Ссылка должна начинаться с https://'); return; }
      if (V.sheet === 'web' && !val) { toast('Веб-версия обязательна'); return; }
      var sw = document.getElementById('notify'), notify = !!(sw && sw.classList.contains('on'));
      var nh = hostOf(val), same = nh === ap.domain || nh.slice(-(ap.domain.length + 1)) === '.' + ap.domain;
      if (V.sheet === 'web' && !same && !confirm('Новый домен ' + nh + ' нужно будет подтвердить заново, до этого приложение не будет видно в каталоге. Продолжить?')) return;
      var f = V.sheet === 'web' ? { web: val, domain: same ? ap.domain : nh } : { appstore: val };
      var label = 'Обновлена ' + (V.sheet === 'web' ? 'веб-версия' : 'ссылка App Store');
      V.sheet = null;
      upd(ap.id, f).then(function () { return hist(ap.id, label, notify); }).then(function () { return refresh(notify ? 'Сохранено · подписчики уведомлены' : 'Сохранено'); }).catch(fail);
    }
    else if (a === 'toplan') { V.sheet = null; go('plan'); }
    else if (a === 'buy') { toast('Онлайн-оплата скоро. Напишите нам в Telegram'); }
    else if (a === 'submit') { upd(ap.id, { status: 'review' }).then(function () { return hist(ap.id, 'Отправлено на проверку'); }).then(function () { return refresh('Отправлено на проверку'); }).catch(fail); }
    else if (a === 'unpub') { upd(ap.id, { status: 'draft' }).then(function () { return hist(ap.id, 'Снято с публикации'); }).then(function () { return refresh('Снято с публикации'); }).catch(fail); }
    else if (a === 'approve') { upd(ap.id, { status: 'pub' }).then(function () { return hist(ap.id, 'Опубликовано в каталоге'); }).then(function () { return refresh('Опубликовано'); }).catch(fail); }
    else if (a === 'reject') { upd(ap.id, { status: 'draft' }).then(function () { return hist(ap.id, 'Отклонено модератором'); }).then(function () { V.screen = 'apps'; return refresh('Отклонено'); }).catch(fail); }
    else if (a === 'delapp') {
      if (!confirm('Удалить «' + ap.name + '»? Это нельзя отменить.')) return;
      var imgs = [ap.icon].concat(ap.shots || []).filter(Boolean);
      sb.from('apps').delete().eq('id', ap.id).then(function (r) { if (r.error) throw r.error; imgs.forEach(rmImg); V.screen = 'apps'; V.tab = 'apps'; return refresh('Удалено'); }).catch(fail);
    }
    else if (a === 'focus') { var si = document.getElementById('sq'); if (si) si.focus(); }
    else if (a === 'delshot') {
      var rm = ap.shots[+d.i], rest = ap.shots.filter(function (_, i) { return i !== +d.i; });
      upd(ap.id, { shots: rest }).then(function () { ap.shots = rest; rmImg(rm); render(); toast('Скриншот удалён'); }).catch(fail);
    }
    else if (a === 'statapp') { V.statApp = d.id; render(); }
    else if (window.KPX) KPX.click(a, el, d);
  });
  document.addEventListener('click', function (e) {
    var bg = e.target.classList && e.target.classList.contains('sheet-bg');
    if (bg) { V.sheet = null; render(); }
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !S.user && (e.target.id === 'pw' || e.target.id === 'em')) doAuth(); });

  window.KP = { sb: sb, S: S, V: V, ICON: ICON, render: render, go: go, toast: toast, fail: fail, esc: esc, nav: nav, hdr: hdr, appIcon: appIcon, readImg: readImg, canvasBlob: canvasBlob, putImg: putImg, rmImg: rmImg, dstr: dstr, fmt: fmt };

  render();
  sb.auth.getSession().then(function (r) {
    var s = r.data && r.data.session;
    if (!s) { S.ready = true; render(); return; }
    S.user = s.user;
    return load().then(function () { S.ready = true; render(); });
  }).catch(function (x) { S.ready = true; render(); fail(x); });
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') { S.user = null; render(); } });
  if (window.KPX && KPX.init) KPX.init();
  if ('serviceWorker' in navigator) { window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); }); }
})();
