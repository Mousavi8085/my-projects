/* Ковчег Партнёр — витрина (только для администратора) */
(function () {
  var VT = { loaded: false, banners: [], cols: [], hero: [], top: [], apps: [], run: null, ban: null, col: null, pick: null };
  function K() { return window.KP; }
  function esc(s) { return K().esc(s); }
  function pubApp(id) { return VT.apps.filter(function (a) { return a.id === id; })[0]; }
  function ico(a, s) { return K().appIcon({ icon: a.icon_url, color: a.color || '#8E8E93', name: a.name }, s); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function chk(r) { if (r.error) throw r.error; return r.data; }
  function sbtn(a, label, extra) { return '<button class="pill soft" data-a="' + a + '" ' + (extra || '') + ' style="height:30px;padding:0 11px">' + label + '</button>'; }
  function sw(a, on) { return '<button class="switch' + (on ? ' on' : '') + '" data-a="' + a + '" aria-label="Активно"></button>'; }

  function load() {
    var sb = K().sb;
    return Promise.all([
      sb.from('banners').select('*').order('sort').order('created_at', { ascending: false }),
      sb.from('collections').select('*').order('sort').order('created_at'),
      sb.from('showcase').select('*'),
      sb.from('apps').select('id,name,icon_url,color,cat,appstore,as_status,as_checked_at,as_name').eq('status', 'pub').order('name'),
      sb.from('monitor_runs').select('*').order('id', { ascending: false }).limit(1)
    ]).then(function (r) {
      VT.run = (chk(r[4]) || [])[0] || null;
      VT.banners = chk(r[0]) || []; VT.cols = chk(r[1]) || []; VT.apps = chk(r[3]) || [];
      (chk(r[2]) || []).forEach(function (s) { VT[s.slot] = (s.app_ids || []).filter(pubApp); });
      VT.loaded = true;
    });
  }
  function reload(msg) { return load().then(function () { K().render(); if (msg) K().toast(msg); }).catch(K().fail); }
  function setSlot(slot, ids, msg) { return K().sb.from('showcase').update({ app_ids: ids }).eq('slot', slot).then(function (r) { if (r.error) throw r.error; VT[slot] = ids; K().render(); K().toast(msg); }).catch(K().fail); }

  function banState(b) {
    var t = today();
    if (!b.active) return ['Выключен', '#8E8E93'];
    if (b.starts_at && b.starts_at > t) return ['С ' + b.starts_at, '#FF9500'];
    if (b.ends_at && b.ends_at < t) return ['Завершён', '#8E8E93'];
    return ['Показывается', '#34C759'];
  }
  function banThumb(b, w, h) {
    return '<span style="width:' + w + 'px;height:' + h + 'px;border-radius:8px;flex-shrink:0;display:block;background:' + (b.image_url ? 'center/cover no-repeat url(' + esc(b.image_url) + ')' : esc(b.bg || '#0A84FF')) + '"></span>';
  }
  function empty(t) { return '<div class="row" style="cursor:default"><span class="row-in"><span class="row-t"><small>' + t + '</small></span></span></div>'; }

  var MS = { ok: ['Есть в App Store', '#34C759'], gone: ['Нет в App Store России', '#FF3B30'], unknown: ['Не удалось проверить ссылку', '#8E8E93'] };
  function when(iso) { if (!iso) return '—'; var d = new Date(iso); return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  function monitor() {
    var r = VT.run, list = VT.apps.filter(function (a) { return a.appstore; });
    var rows = list.length ? list.map(function (a) {
      var m = MS[a.as_status] || MS.unknown;
      return '<div class="row" style="cursor:default">' + ico(a, 40) + '<span class="row-in"><span class="row-t"><b>' + esc(a.name) + '</b><small><span class="dot" style="display:inline-block;background:' + m[1] + ';margin-right:5px"></span>' + m[0] + (a.as_status === 'ok' && a.as_name ? ' · «' + esc(a.as_name) + '»' : '') + '</small></span></span></div>';
    }).join('') : empty('Нет опубликованных приложений со ссылкой App Store');
    return '<div class="sec"><div class="sec-h">Мониторинг App Store</div><div class="group">' +
      '<div class="row" style="cursor:default"><span class="row-in"><span class="row-t"><b>Последняя проверка</b><small>' + (r ? when(r.started_at) + ' · проверено ' + r.checked + ' · изменений ' + r.changed + (r.unresolved ? ' · не распознано ' + r.unresolved : '') + (r.note ? ' · ошибка' : '') : 'ещё не было') + '</small></span></span></div>' +
      rows + '</div><div class="sec-f">Автоматически каждый час по App Store России. Если приложение удалят или вернут, это появится в ленте каталога.</div></div>' +
      '<button class="btn plain" data-a="xmonrun"' + (VT.mon ? ' disabled' : '') + '>' + (VT.mon ? 'Проверяем…' : 'Проверить сейчас') + '</button>';
  }

  function scVit() {
    var P = K();
    if (!VT.loaded) return '<div class="page">' + P.hdr('Витрина', 'Главная «Где скачать»') + '<div class="sec-f">Загрузка…</div></div>';
    var banners = VT.banners.length ? VT.banners.map(function (b) {
      var s = banState(b);
      return '<button class="row" data-a="xban" data-id="' + b.id + '">' + banThumb(b, 64, 32) + '<span class="row-in"><span class="row-t"><b>' + esc(b.title || 'Без заголовка') + '</b><small><span class="dot" style="display:inline-block;background:' + s[1] + ';margin-right:5px"></span>' + s[0] + ' · ' + P.fmt(b.views) + ' показов · ' + P.fmt(b.clicks) + ' кликов</small></span>' + P.ICON.chev + '</span></button>';
    }).join('') : empty('Баннеров пока нет');
    var h = VT.hero[0] && pubApp(VT.hero[0]);
    var hero = '<button class="row" data-a="xpick" data-m="hero">' + (h ? ico(h, 44) : '<span class="ico" style="background:#FF9500">' + P.ICON.tPlan.replace(/width="26" height="26"/, 'width="17" height="17"').replace('currentColor', '#fff') + '</span>') +
      '<span class="row-in"><span class="row-t"><b>' + (h ? esc(h.name) : 'Не выбрано') + '</b><small>Большая карточка вверху главной</small></span>' + P.ICON.chev + '</span></button>';
    var top = VT.top.length ? VT.top.map(function (id, i) {
      var a = pubApp(id);
      return '<div class="row" style="cursor:default">' + ico(a, 40) + '<span class="row-in"><span class="row-t"><b>' + (i + 1) + '. ' + esc(a.name) + '</b></span>' +
        (i ? sbtn('xtopup', '↑', 'data-i="' + i + '"') : '') + (i < VT.top.length - 1 ? sbtn('xtopdn', '↓', 'data-i="' + i + '"') : '') + sbtn('xtoprm', '✕', 'data-i="' + i + '" aria-label="Убрать"') + '</span></div>';
    }).join('') : empty('Топ пуст — на главной покажем все приложения');
    var cols = VT.cols.length ? VT.cols.map(function (c) {
      return '<button class="row" data-a="xcol" data-id="' + c.id + '"><span class="row-in"><span class="row-t"><b>' + esc(c.title) + '</b><small>' + c.app_ids.length + ' прил.' + (c.active ? '' : ' · скрыта') + '</small></span>' + P.ICON.chev + '</span></button>';
    }).join('') : empty('Подборок пока нет');
    return '<div class="page">' + P.hdr('Витрина', 'Главная «Где скачать»') +
      (VT.apps.length ? '' : '<div class="demo">В каталоге пока нет опубликованных приложений. Опубликуйте их — тогда их можно будет выбрать для витрины.</div>') +
      '<div class="sec"><div class="sec-h">Баннеры</div><div class="group">' + banners + '</div><div class="sec-f">Карусель вверху главной. Показы и клики считаются автоматически.</div></div>' +
      '<button class="btn blue" data-a="xbannew">Добавить баннер</button>' +
      '<div class="sec"><div class="sec-h">Приложение дня</div><div class="group">' + hero + (h ? '<button class="row" data-a="xheroclr"><span class="row-in"><span class="row-t"><b style="color:#FF3B30">Убрать</b></span></span></button>' : '') + '</div></div>' +
      '<div class="sec"><div class="sec-h">Топ на главной · ' + VT.top.length + '</div><div class="group">' + top + '</div>' +
      (VT.apps.length > VT.top.length ? '' : '') + '</div>' +
      '<button class="btn plain" data-a="xpick" data-m="top">Добавить в топ</button>' +
      '<div class="sec"><div class="sec-h">Подборки</div><div class="group">' + cols + '</div><div class="sec-f">Каждая подборка — отдельная лента на главной, например «Банки».</div></div>' +
      '<button class="btn plain" data-a="xcolnew">Новая подборка</button>' + monitor() + '</div>';
  }

  function scBan() {
    var P = K(), b = VT.ban; if (!b) { P.V.screen = 'vit'; return scVit(); }
    var opts = '<option value="">Внешняя ссылка</option>' + VT.apps.map(function (a) { return '<option value="' + a.id + '"' + (b.app_id === a.id ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('');
    var ctr = b.views ? Math.round(b.clicks / b.views * 1000) / 10 + '%' : '—';
    return '<div class="page">' + P.nav('Витрина', 'vit') + '<h1 class="title" style="font-size:28px">' + (b.id ? 'Баннер' : 'Новый баннер') + '</h1>' +
      '<div style="position:relative;aspect-ratio:2/1;border-radius:16px;overflow:hidden;background:' + (b.image_url ? 'center/cover no-repeat url(' + esc(b.image_url) + ')' : esc(b.bg)) + ';display:flex;flex-direction:column;justify-content:flex-end;padding:16px;color:#fff">' +
      '<span style="position:absolute;inset:0;background:linear-gradient(180deg,transparent 35%,rgba(0,0,0,.55))"></span>' +
      '<b style="position:relative;font-size:22px;line-height:1.15">' + esc(b.title || 'Заголовок') + '</b><span style="position:relative;font-size:14px;opacity:.9">' + esc(b.subtitle || '') + '</span></div>' +
      '<div style="display:flex;gap:10px;align-items:center"><label for="banfile" class="pill soft" style="display:inline-flex;align-items:center">' + (VT.busy ? 'Загрузка…' : (b.image_url ? 'Заменить картинку' : 'Загрузить картинку')) + '</label>' +
      (b.image_url ? sbtn('xbanimgrm', 'Убрать') : '') + '<span style="font-size:13px;color:#6C6C70">1200×600</span><input id="banfile" type="file" accept="image/*" hidden></div>' +
      '<div class="sec"><div class="sec-h">Текст</div><div class="group">' +
      '<div class="field"><label for="b-t">Заголовок</label><input id="b-t" data-x="title" maxlength="60" value="' + esc(b.title) + '" placeholder="Например, MAX снова в App Store"></div>' +
      '<div class="field"><label for="b-s">Подзаголовок</label><input id="b-s" data-x="subtitle" maxlength="90" value="' + esc(b.subtitle) + '" placeholder="Короткое пояснение"></div>' +
      '<div class="field"><label for="b-bg">Цвет фона (если нет картинки)</label><input id="b-bg" data-x="bg" type="color" value="' + esc(b.bg) + '" style="height:34px"></div></div></div>' +
      '<div class="sec"><div class="sec-h">Куда ведёт</div><div class="group">' +
      '<div class="field"><label for="b-app">Приложение</label><select id="b-app" data-x="app_id">' + opts + '</select></div>' +
      (b.app_id ? '' : '<div class="field"><label for="b-url">Ссылка</label><input id="b-url" data-x="url" type="url" inputmode="url" value="' + esc(b.url) + '" placeholder="https://…"></div>') + '</div></div>' +
      '<div class="sec"><div class="sec-h">Расписание</div><div class="group">' +
      '<div class="field"><label for="b-from">Показывать с</label><input id="b-from" data-x="starts_at" type="date" value="' + esc(b.starts_at || '') + '"></div>' +
      '<div class="field"><label for="b-to">по (включительно)</label><input id="b-to" data-x="ends_at" type="date" value="' + esc(b.ends_at || '') + '"></div>' +
      '<div class="row" style="cursor:default"><span class="row-in"><span class="row-t"><b>Активен</b></span>' + sw('xbanact', b.active) + '</span></div></div>' +
      '<div class="sec-f">Пустые даты — без ограничения.</div></div>' +
      (b.id ? '<div class="stats"><div class="stat"><span>Показы</span><b>' + P.fmt(b.views) + '</b></div><div class="stat"><span>Клики</span><b>' + P.fmt(b.clicks) + '</b></div><div class="stat"><span>CTR</span><b>' + ctr + '</b></div></div>' : '') +
      '<button class="btn blue" data-a="xbansave"' + (VT.busy ? ' disabled' : '') + '>Сохранить</button>' +
      (b.id ? '<button class="btn red" data-a="xbandel">Удалить баннер</button>' : '') + '</div>';
  }

  function scCol() {
    var P = K(), c = VT.col; if (!c) { P.V.screen = 'vit'; return scVit(); }
    var list = c.app_ids.length ? c.app_ids.map(function (id, i) {
      var a = pubApp(id); if (!a) return '';
      return '<div class="row" style="cursor:default">' + ico(a, 40) + '<span class="row-in"><span class="row-t"><b>' + esc(a.name) + '</b></span>' +
        (i ? sbtn('xcup', '↑', 'data-i="' + i + '"') : '') + (i < c.app_ids.length - 1 ? sbtn('xcdn', '↓', 'data-i="' + i + '"') : '') + sbtn('xcrm', '✕', 'data-i="' + i + '" aria-label="Убрать"') + '</span></div>';
    }).join('') : empty('Добавьте приложения');
    return '<div class="page">' + P.nav('Витрина', 'vit') + '<h1 class="title" style="font-size:28px">' + (c.id ? 'Подборка' : 'Новая подборка') + '</h1>' +
      '<div class="group"><div class="field"><label for="c-t">Название</label><input id="c-t" data-x="ctitle" maxlength="60" value="' + esc(c.title) + '" placeholder="Например, Банки"></div>' +
      '<div class="row" style="cursor:default"><span class="row-in"><span class="row-t"><b>Показывать на главной</b></span>' + sw('xcolact', c.active) + '</span></div></div>' +
      '<div class="sec"><div class="sec-h">Приложения · ' + c.app_ids.length + '</div><div class="group">' + list + '</div></div>' +
      '<button class="btn plain" data-a="xpick" data-m="col">Добавить приложение</button>' +
      '<button class="btn blue" data-a="xcolsave">Сохранить</button>' +
      (c.id ? '<button class="btn red" data-a="xcoldel">Удалить подборку</button>' : '') + '</div>';
  }

  function sheet() {
    var P = K(), m = VT.pick, used = m === 'top' ? VT.top : m === 'col' && VT.col ? VT.col.app_ids : [];
    var list = VT.apps.filter(function (a) { return used.indexOf(a.id) < 0; });
    var title = m === 'hero' ? 'Приложение дня' : m === 'top' ? 'Добавить в топ' : 'Добавить в подборку';
    return '<div class="sheet-bg"><div class="sheet" data-stop="1" style="max-height:80vh;overflow:auto"><div class="grab"></div><h2 style="margin:0;font-size:22px">' + title + '</h2>' +
      '<div class="group">' + (list.length ? list.map(function (a) {
        return '<button class="row" data-a="xpicked" data-id="' + a.id + '">' + ico(a, 40) + '<span class="row-in"><span class="row-t"><b>' + esc(a.name) + '</b><small>' + esc(a.cat) + '</small></span></span></button>';
      }).join('') : empty('Нет доступных приложений')) + '</div><button class="btn plain" data-a="close">Отмена</button></div></div>';
  }

  function move(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return arr; var x = arr.slice(); var t = x[i]; x[i] = x[j]; x[j] = t; return x; }

  function uploadBanner(file) {
    var P = K(); VT.busy = true; P.render();
    P.readImg(file, function (im) {
      var c = document.createElement('canvas'); c.width = 1200; c.height = 600;
      var r = Math.max(1200 / im.width, 600 / im.height), w = im.width * r, h = im.height * r;
      c.getContext('2d').drawImage(im, (1200 - w) / 2, (600 - h) / 2, w, h);
      P.canvasBlob(c, 0.85).then(function (b) { return P.putImg('banners', 'ban', b); })
        .then(function (url) { VT.ban.image_url = url; VT.busy = false; P.render(); P.toast('Картинка загружена'); })
        .catch(function (x) { VT.busy = false; P.fail(x); });
    });
  }

  window.KPX = {
    screens: { vit: scVit, vban: scBan, vcol: scCol },
    sheet: sheet,
    open: function () { VT.loaded = false; load().then(function () { K().render(); }).catch(K().fail); },
    input: function (t) {
      var k = t.dataset.x;
      if (k === 'ctitle') { if (VT.col) VT.col.title = t.value; return; }
      if (VT.ban) VT.ban[k] = t.value;
    },
    change: function (t) {
      if (t.id === 'banfile' && t.files && t.files[0] && VT.ban) { uploadBanner(t.files[0]); return true; }
      if (t.dataset.x && VT.ban && K().V.screen === 'vban') { VT.ban[t.dataset.x] = t.value; if (t.dataset.x === 'app_id' || t.dataset.x === 'bg') K().render(); return true; }
      return !!t.dataset.x;
    },
    click: function (a, el, d) {
      var P = K(), sb = P.sb, V = P.V;
      if (a === 'xmonrun') {
        if (VT.mon) return; VT.mon = true; P.render();
        sb.functions.invoke('appstore-monitor', { body: {} }).then(function (r) {
          VT.mon = false; if (r.error) throw r.error;
          var d2 = r.data || {}; return reload(d2.skipped ? 'Проверка уже шла недавно' : 'Проверено: ' + (d2.checked || 0) + ' · изменений ' + (d2.changed || 0));
        }).catch(function (x) { VT.mon = false; P.fail(x); });
      }
      else if (a === 'xbannew') { VT.ban = { title: '', subtitle: '', image_url: null, bg: '#0A84FF', app_id: '', url: '', starts_at: '', ends_at: '', active: true, views: 0, clicks: 0 }; P.go('vban'); }
      else if (a === 'xban') { var b = VT.banners.filter(function (x) { return x.id === d.id; })[0]; VT.ban = JSON.parse(JSON.stringify(b)); VT.ban.app_id = VT.ban.app_id || ''; P.go('vban'); }
      else if (a === 'xbanact') { VT.ban.active = !VT.ban.active; P.render(); }
      else if (a === 'xbanimgrm') { VT.ban.image_url = null; P.render(); }
      else if (a === 'xbansave') {
        var b2 = VT.ban;
        if (!b2.title.trim() && !b2.image_url) { P.toast('Добавьте заголовок или картинку'); return; }
        if (!b2.app_id && b2.url && !/^https:\/\/[^\s/]+\.[^\s]+/.test(b2.url)) { P.toast('Ссылка должна начинаться с https://'); return; }
        if (!b2.app_id && !b2.url) { P.toast('Выберите приложение или ссылку'); return; }
        if (b2.starts_at && b2.ends_at && b2.ends_at < b2.starts_at) { P.toast('Дата окончания раньше начала'); return; }
        var row = { title: b2.title.trim(), subtitle: (b2.subtitle || '').trim(), image_url: b2.image_url, bg: b2.bg, app_id: b2.app_id || null, url: b2.app_id ? '' : b2.url.trim(), starts_at: b2.starts_at || null, ends_at: b2.ends_at || null, active: !!b2.active };
        (b2.id ? sb.from('banners').update(row).eq('id', b2.id) : sb.from('banners').insert(row)).then(function (r) { if (r.error) throw r.error; VT.ban = null; V.screen = 'vit'; return reload('Баннер сохранён'); }).catch(P.fail);
      }
      else if (a === 'xbandel') {
        if (!confirm('Удалить баннер?')) return;
        var img = VT.ban.image_url;
        sb.from('banners').delete().eq('id', VT.ban.id).then(function (r) { if (r.error) throw r.error; if (img) P.rmImg(img); VT.ban = null; V.screen = 'vit'; return reload('Баннер удалён'); }).catch(P.fail);
      }
      else if (a === 'xpick') { VT.pick = d.m; V.sheet = 'xpick'; P.render(); }
      else if (a === 'xpicked') {
        V.sheet = null;
        if (VT.pick === 'hero') setSlot('hero', [d.id], 'Приложение дня выбрано');
        else if (VT.pick === 'top') setSlot('top', VT.top.concat([d.id]), 'Добавлено в топ');
        else if (VT.col) { VT.col.app_ids = VT.col.app_ids.concat([d.id]); P.render(); }
      }
      else if (a === 'xheroclr') setSlot('hero', [], 'Приложение дня убрано');
      else if (a === 'xtopup') setSlot('top', move(VT.top, +d.i, -1), 'Порядок изменён');
      else if (a === 'xtopdn') setSlot('top', move(VT.top, +d.i, 1), 'Порядок изменён');
      else if (a === 'xtoprm') setSlot('top', VT.top.filter(function (_, i) { return i !== +d.i; }), 'Убрано из топа');
      else if (a === 'xcolnew') { VT.col = { title: '', app_ids: [], active: true }; P.go('vcol'); }
      else if (a === 'xcol') { var c = VT.cols.filter(function (x) { return x.id === d.id; })[0]; VT.col = { id: c.id, title: c.title, app_ids: c.app_ids.filter(pubApp), active: c.active }; P.go('vcol'); }
      else if (a === 'xcolact') { VT.col.active = !VT.col.active; P.render(); }
      else if (a === 'xcup') { VT.col.app_ids = move(VT.col.app_ids, +d.i, -1); P.render(); }
      else if (a === 'xcdn') { VT.col.app_ids = move(VT.col.app_ids, +d.i, 1); P.render(); }
      else if (a === 'xcrm') { VT.col.app_ids = VT.col.app_ids.filter(function (_, i) { return i !== +d.i; }); P.render(); }
      else if (a === 'xcolsave') {
        var c2 = VT.col; if (!c2.title.trim()) { P.toast('Введите название'); return; }
        var crow = { title: c2.title.trim(), app_ids: c2.app_ids, active: !!c2.active };
        (c2.id ? sb.from('collections').update(crow).eq('id', c2.id) : sb.from('collections').insert(crow)).then(function (r) { if (r.error) throw r.error; VT.col = null; V.screen = 'vit'; return reload('Подборка сохранена'); }).catch(P.fail);
      }
      else if (a === 'xcoldel') {
        if (!confirm('Удалить подборку?')) return;
        sb.from('collections').delete().eq('id', VT.col.id).then(function (r) { if (r.error) throw r.error; VT.col = null; V.screen = 'vit'; return reload('Подборка удалена'); }).catch(P.fail);
      }
    }
  };
})();
