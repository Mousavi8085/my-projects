/* Ковчег Партнёр — аккаунты Apple Developer и автоматическая регистрация iPhone (только администратор).
   Экран открывается поверх приложения: пул аккаунтов, места, устройства, очередь. */
(function () {
  function K() { return window.KP; }
  function fa() { try { return localStorage.getItem('kovcheg-lang') === 'fa'; } catch (e) { return false; } }
  function T(ru, f) { return fa() ? f : ru; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function isAdmin() { var k = K(); return !!(k && k.S.user && k.S.profile && k.S.profile.is_admin); }
  function dt(s) { return s ? new Date(s).toLocaleString(fa() ? 'fa-IR' : 'ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; }
  function dd(s) { return s ? new Date(s).toLocaleDateString(fa() ? 'fa-IR' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; }

  var D = { open: false, tab: 'acc', accs: null, devs: null, add: false, busy: '', p8: '', p8name: '', err: '' };
  var ov = null;

  var css = document.createElement('style');
  css.textContent =
    '#dv{position:fixed;inset:0;z-index:15;overflow-y:auto;-webkit-overflow-scrolling:touch;background:radial-gradient(110% 55% at 0% 0%,#DCEBFF 0%,rgba(220,235,255,0) 60%),radial-gradient(100% 50% at 100% 100%,#EEE3FF 0%,rgba(238,227,255,0) 60%),#F2F2F7}' +
    '#dv .page{padding-bottom:calc(env(safe-area-inset-bottom) + 40px)}' +
    '#dv .chip{display:inline-block;font-size:12px;font-weight:600;padding:2px 8px;border-radius:99px;color:#fff;vertical-align:1px}' +
    '#dv .meter{height:6px;border-radius:99px;background:#E5E5EA;overflow:hidden;margin-top:6px}#dv .meter i{display:block;height:100%;border-radius:99px}' +
    '#dv .acts{display:flex;gap:8px;flex-wrap:wrap;padding:0 14px 12px}' +
    '#dv .err{color:#FF3B30;font-size:13px;padding:0 16px;white-space:pre-line}' +
    '#dv .mono{font-family:ui-monospace,Menlo,monospace;font-size:12px;color:#6C6C70}' +
    '#dv ol{margin:0;padding:12px 14px 12px 34px;font-size:15px;line-height:1.5}' +
    'html[dir=rtl] #dv ol{padding:12px 34px 12px 14px}';
  document.head.appendChild(css);

  var ST = {
    ok: ['#34C759', 'Работает', 'فعال'], new: ['#8E8E93', 'Новый', 'جدید'], error: ['#FF3B30', 'Ошибка', 'خطا'],
    paused: ['#FF9500', 'Пауза', 'متوقف'], dead: ['#1C1C1E', 'Заблокирован', 'مسدود'],
  };
  var DS = {
    registered: ['#34C759', 'Зарегистрирован', 'ثبت شد'], pending: ['#8E8E93', 'В очереди', 'در صف'],
    no_slots: ['#FF9500', 'Ждёт места', 'منتظر جای خالی'], failed: ['#FF3B30', 'Ошибка', 'خطا'],
  };
  function chip(m, s) { var x = m[s] || ['#8E8E93', s, s]; return '<span class="chip" style="background:' + x[0] + '">' + T(x[1], x[2]) + '</span>'; }

  function load() {
    var k = K(); if (!k) return;
    k.sb.from('dev_accounts').select('*').order('created_at').then(function (r) { if (!r.error) { D.accs = r.data || []; draw(); } });
    k.sb.from('devices').select('id,udid,product,ios_version,serial,device_name,device_class,status,last_error,account_id,created_at,registered_at').order('created_at', { ascending: false }).limit(200)
      .then(function (r) { if (!r.error) { D.devs = r.data || []; draw(); } });
  }
  function call(body) {
    return K().sb.functions.invoke('asc', { body: body }).then(function (r) {
      if (r.error) {
        var ctx = r.error.context;
        if (ctx && ctx.json) return ctx.json().then(function (j) { throw new Error((j && (j.message || j.error)) || 'error'); }, function () { throw r.error; });
        throw r.error;
      }
      return r.data;
    });
  }

  function summary() {
    var a = D.accs || [], d = D.devs || [], live = a.filter(function (x) { return x.status === 'ok'; });
    var cap = 0, used = 0; live.forEach(function (x) { cap += x.iphone_limit; used += Math.min(x.iphones_used, x.iphone_limit); });
    var q = d.filter(function (x) { return x.status !== 'registered'; }).length;
    return '<div class="stats"><div class="stat"><span>' + T('Аккаунты', 'حساب‌ها') + '</span><b>' + live.length + '/' + a.length + '</b></div>' +
      '<div class="stat"><span>' + T('Свободно iPhone', 'جای خالی آیفون') + '</span><b style="color:' + (cap - used > 10 ? '#34C759' : '#FF9500') + '">' + (cap - used) + '</b></div>' +
      '<div class="stat"><span>' + T('Очередь', 'صف') + '</span><b style="color:' + (q ? '#FF9500' : '#1C1C1E') + '">' + q + '</b></div></div>';
  }

  function accCard(x) {
    var pct = Math.min(100, Math.round(100 * x.iphones_used / Math.max(1, x.iphone_limit)));
    var col = pct >= 100 ? '#FF3B30' : pct >= 85 ? '#FF9500' : '#007AFF';
    var regs = (D.devs || []).filter(function (d) { return d.account_id === x.id && d.status === 'registered'; }).length;
    var b = D.busy === x.id;
    return '<div class="group">' +
      '<div class="row" style="cursor:default"><span class="ico" style="background:#1C1C1E;font-size:16px"></span><span class="row-in"><span class="row-t"><b>' + esc(x.label) + ' ' + chip(ST, x.status) + '</b>' +
      '<small>iPhone ' + x.iphones_used + '/' + x.iphone_limit + ' · iPad ' + x.ipads_used + '/' + x.ipad_limit + ' · ' + T('через систему: ', 'از طریق سیستم: ') + regs + '</small>' +
      '<div class="meter"><i style="width:' + pct + '%;background:' + col + '"></i></div>' +
      '<small class="mono">Key ' + esc(x.key_id) + (x.renew_at ? ' · ' + T('продление ', 'تمدید ') + esc(dd(x.renew_at)) : '') + (x.checked_at ? ' · ' + esc(dt(x.checked_at)) : '') + '</small>' +
      (x.last_error ? '<small style="color:#FF3B30;white-space:normal">' + esc(x.last_error) + '</small>' : '') +
      '</span></span></div>' +
      '<div class="acts">' +
      '<button class="pill soft" data-dv="sync" data-id="' + x.id + '"' + (b ? ' disabled' : '') + '>' + (b ? T('Проверка…', 'در حال بررسی…') : T('Проверить', 'بررسی')) + '</button>' +
      (x.status === 'paused' ? '<button class="pill soft" data-dv="resume" data-id="' + x.id + '">' + T('Включить', 'فعال کن') + '</button>' : '<button class="pill soft" data-dv="pause" data-id="' + x.id + '">' + T('Пауза', 'توقف') + '</button>') +
      (x.status !== 'dead' ? '<button class="pill soft" style="color:#FF3B30" data-dv="dead" data-id="' + x.id + '">' + T('Заблокирован', 'مسدود شد') + '</button>' : '') +
      '<button class="pill soft" style="color:#FF3B30" data-dv="del" data-id="' + x.id + '">' + T('Удалить', 'حذف') + '</button>' +
      '</div></div>';
  }

  function addForm() {
    if (!D.add) return '<button class="btn blue" data-dv="addopen">' + T('Добавить аккаунт Apple', 'افزودن حساب اپل') + '</button>';
    var b = D.busy === 'add';
    return '<div class="sec"><div class="sec-h">' + T('Новый аккаунт', 'حساب جدید') + '</div><div class="group">' +
      '<div class="field"><label>' + T('Название (для себя)', 'نام (برای خودتان)') + '</label><input id="dv-label" placeholder="' + T('Например: Аккаунт 1 — Душанбе', 'مثلاً: حساب ۱ — دوشنبه') + '"></div>' +
      '<div class="field"><label>Issuer ID</label><input id="dv-iss" autocapitalize="off" autocomplete="off" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"></div>' +
      '<div class="field"><label>Key ID</label><input id="dv-kid" autocapitalize="characters" autocomplete="off" placeholder="ABCDE12345" maxlength="10"></div>' +
      '<label class="row" style="cursor:pointer"><input type="file" accept=".p8,text/plain,application/octet-stream" id="dv-p8" style="display:none"><span class="row-in"><span class="row-t"><b style="color:#007AFF">' + (D.p8 ? '✓ ' + esc(D.p8name) : T('Выбрать файл ключа .p8', 'انتخاب فایل کلید .p8')) + '</b><small>' + T('Файл AuthKey_XXXX.p8 из App Store Connect', 'فایل AuthKey_XXXX.p8 از App Store Connect') + '</small></span></span></label>' +
      '<div class="field"><label>' + T('Дата продления подписки (необязательно)', 'تاریخ تمدید اشتراک (اختیاری)') + '</label><input id="dv-renew" type="date"></div>' +
      '</div>' + (D.err ? '<div class="err">' + esc(D.err) + '</div>' : '') +
      '<button class="btn blue" data-dv="addsave"' + (b ? ' disabled' : '') + '>' + (b ? T('Проверяем ключ в Apple…', 'در حال بررسی کلید در اپل…') : T('Проверить и добавить', 'بررسی و افزودن')) + '</button>' +
      '<button class="btn plain" data-dv="addclose">' + T('Отмена', 'انصراف') + '</button>' +
      '<div class="sec-f">' + T('Ключ хранится в зашифрованном хранилище и никогда не показывается в панели.', 'کلید در فضای رمزگذاری‌شده نگه داشته می‌شود و هرگز در پنل نمایش داده نمی‌شود.') + '</div></div>';
  }

  function howto() {
    return '<div class="sec"><div class="sec-h">' + T('Где взять ключ', 'کلید را از کجا بگیرم') + '</div><div class="group"><ol>' +
      (fa()
        ? '<li>وارد <b>appstoreconnect.apple.com</b> شوید (با Apple ID صاحب حساب).</li><li>Users and Access ← Integrations ← App Store Connect API.</li><li>«Generate API Key» را بزنید، نقش <b>Admin</b> را انتخاب کنید.</li><li><b>Issuer ID</b> بالای صفحه و <b>Key ID</b> در جدول است. فایل <b>.p8</b> را دانلود کنید (فقط یک بار قابل دانلود است).</li>'
        : '<li>Войдите в <b>appstoreconnect.apple.com</b> (Apple ID владельца аккаунта).</li><li>Users and Access → Integrations → App Store Connect API.</li><li>Нажмите «Generate API Key», роль <b>Admin</b>.</li><li><b>Issuer ID</b> — вверху страницы, <b>Key ID</b> — в таблице. Скачайте файл <b>.p8</b> (его можно скачать только один раз).</li>') +
      '</ol></div></div>';
  }

  function devRow(d) {
    var acc = (D.accs || []).filter(function (a) { return a.id === d.account_id; })[0];
    return '<div class="row" style="cursor:default"><span class="ico" style="background:' + (d.device_class === 'IPAD' ? '#5856D6' : '#007AFF') + ';font-size:15px">' + (d.device_class === 'IPAD' ? '▭' : '▯') + '</span><span class="row-in"><span class="row-t">' +
      '<b>' + esc(d.device_name || d.product || 'iPhone') + ' ' + chip(DS, d.status) + '</b>' +
      '<small>' + esc(d.product || '') + (d.ios_version ? ' · ' + esc(d.ios_version) : '') + (acc ? ' · ' + esc(acc.label) : '') + ' · ' + esc(dt(d.registered_at || d.created_at)) + '</small>' +
      '<small class="mono">UDID ' + esc(d.udid) + (d.serial ? ' · SN ' + esc(d.serial) : '') + '</small>' +
      (d.last_error && d.status !== 'registered' ? '<small style="color:#FF3B30;white-space:normal">' + esc(d.last_error) + '</small>' : '') +
      '</span></span></div>';
  }

  function draw() {
    if (!D.open) return;
    if (!ov) { ov = document.createElement('div'); ov.id = 'dv'; document.body.appendChild(ov); }
    var keep = {}; ['dv-label', 'dv-iss', 'dv-kid', 'dv-renew'].forEach(function (id) { var e = document.getElementById(id); if (e) keep[id] = e.value; });
    var html = '<div class="page"><div class="nav"><button class="back" data-dv="close">‹ ' + T('Профиль', 'پروفایل') + '</button>' +
      '<button class="pill soft" data-dv="reload">' + T('Обновить', 'تازه‌سازی') + '</button></div>' +
      '<h1 class="title">' + T('iPhone и аккаунты', 'آیفون‌ها و حساب‌ها') + '</h1>' +
      (D.accs === null || D.devs === null ? '<div class="sec-f">' + T('Загрузка…', 'در حال بارگذاری…') + '</div>' : summary()) +
      '<div class="seg" style="grid-template-columns:1fr 1fr"><button class="' + (D.tab === 'acc' ? 'on' : '') + '" data-dv="tab" data-t="acc">' + T('Аккаунты Apple', 'حساب‌های اپل') + '</button><button class="' + (D.tab === 'dev' ? 'on' : '') + '" data-dv="tab" data-t="dev">' + T('Устройства', 'دستگاه‌ها') + '</button></div>';
    if (D.tab === 'acc') {
      html += addForm();
      if (D.accs && D.accs.length) html += '<div class="sec"><div class="sec-h">' + T('Пул аккаунтов', 'استخر حساب‌ها') + '</div>' + D.accs.map(accCard).join('') +
        '<div class="sec-f">' + T('Новые iPhone регистрируются в первом рабочем аккаунте со свободным местом. Apple даёт 100 iPhone в год на аккаунт; удалённые устройства освобождают место только после продления.', 'آیفون‌های جدید در اولین حساب فعالی که جای خالی دارد ثبت می‌شوند. اپل به هر حساب سالی ۱۰۰ آیفون می‌دهد؛ جای دستگاه حذف‌شده فقط بعد از تمدید آزاد می‌شود.') + '</div></div>';
      else if (D.accs) html += '<div class="sec-f">' + T('Пока нет аккаунтов. Добавьте первый — и регистрация iPhone заработает автоматически.', 'هنوز حسابی نیست. اولین حساب را اضافه کنید تا ثبت آیفون خودکار کار کند.') + '</div>';
      html += howto();
    } else {
      var q = (D.devs || []).filter(function (x) { return x.status !== 'registered'; });
      if (q.length) html += '<button class="btn blue" data-dv="retry"' + (D.busy === 'retry' ? ' disabled' : '') + '>' + (D.busy === 'retry' ? T('Регистрируем…', 'در حال ثبت…') : T('Зарегистрировать очередь', 'ثبت دستگاه‌های در صف') + ' (' + q.length + ')') + '</button>';
      html += '<div class="sec"><div class="sec-h">' + T('Последние устройства', 'آخرین دستگاه‌ها') + ' · ' + (D.devs || []).length + '</div><div class="group">' +
        ((D.devs || []).length ? D.devs.map(devRow).join('') : '<div class="row" style="cursor:default"><span class="row-in"><span class="row-t"><small style="white-space:normal">' + T('Устройств пока нет. Пользователь регистрирует iPhone в каталоге: «Профиль» → «Зарегистрировать iPhone».', 'هنوز دستگاهی نیست. کاربر در کاتالوگ آیفونش را ثبت می‌کند: «پروفایل» ← «ثبت آیفون».') + '</small></span></span></div>') +
        '</div></div>';
    }
    html += '</div>';
    ov.innerHTML = html;
    for (var id in keep) { var e = document.getElementById(id); if (e) e.value = keep[id]; }
  }

  function openDv() { D.open = true; D.accs = D.accs || null; draw(); load(); }
  function closeDv() { D.open = false; if (ov) { ov.remove(); ov = null; } }

  document.addEventListener('change', function (e) {
    var t = e.target; if (!t || t.id !== 'dv-p8' || !t.files || !t.files[0]) return;
    var f = t.files[0], r = new FileReader();
    r.onload = function () { D.p8 = String(r.result || ''); D.p8name = f.name; D.err = /BEGIN PRIVATE KEY/.test(D.p8) ? '' : T('Это не файл ключа .p8', 'این فایل کلید .p8 نیست'); if (D.err) D.p8 = ''; draw(); };
    r.readAsText(f);
  }, true);

  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-dv]'); if (!el) return;
    e.preventDefault(); e.stopPropagation();
    var k = K(), a = el.getAttribute('data-dv'), id = el.getAttribute('data-id');
    if (a === 'open') return openDv();
    if (a === 'close') return closeDv();
    if (a === 'reload') return load();
    if (a === 'tab') { D.tab = el.getAttribute('data-t'); return draw(); }
    if (a === 'addopen') { D.add = true; D.err = ''; return draw(); }
    if (a === 'addclose') { D.add = false; D.p8 = ''; D.p8name = ''; D.err = ''; return draw(); }
    if (a === 'addsave') {
      var v = function (i) { var x = document.getElementById(i); return x ? x.value.trim() : ''; };
      var body = { action: 'add', label: v('dv-label'), issuer_id: v('dv-iss'), key_id: v('dv-kid').toUpperCase(), p8: D.p8, renew_at: v('dv-renew') || null };
      if (!body.label || !body.issuer_id || !body.key_id || !body.p8) { D.err = T('Заполните все поля и выберите файл .p8', 'همه فیلدها را پر کنید و فایل .p8 را انتخاب کنید'); return draw(); }
      D.busy = 'add'; D.err = ''; draw();
      return call(body).then(function (r) {
        D.busy = ''; D.add = false; D.p8 = ''; D.p8name = '';
        k.toast(T('Аккаунт добавлен', 'حساب اضافه شد')); load();
        // devices that waited for a free slot go first
        call({ action: 'retry' }).then(load, load);
      }, function (er) { D.busy = ''; D.err = er.message || String(er); draw(); });
    }
    if (a === 'sync') { D.busy = id; draw(); return call({ action: 'sync', id: id }).then(function () { D.busy = ''; load(); }, function (er) { D.busy = ''; draw(); k.fail(er); }); }
    if (a === 'pause' || a === 'resume' || a === 'dead') {
      if (a === 'dead' && !confirm(T('Отметить аккаунт как заблокированный Apple? Новые iPhone в него больше не пойдут.', 'این حساب را مسدودشده توسط اپل علامت بزنم؟ دیگر آیفون جدیدی در آن ثبت نمی‌شود.'))) return;
      return k.sb.from('dev_accounts').update({ status: a === 'pause' ? 'paused' : a === 'dead' ? 'dead' : 'ok' }).eq('id', id).then(function (r) { if (r.error) k.fail(r.error); load(); });
    }
    if (a === 'del') {
      if (!confirm(T('Удалить аккаунт из системы? Ключ будет стёрт. Устройства в самом Apple останутся.', 'حساب از سیستم حذف شود؟ کلید پاک می‌شود. دستگاه‌ها در خود اپل باقی می‌مانند.'))) return;
      return k.sb.from('dev_accounts').delete().eq('id', id).then(function (r) { if (r.error) k.fail(r.error); else k.toast(T('Удалено', 'حذف شد')); load(); });
    }
    if (a === 'retry') {
      D.busy = 'retry'; draw();
      return call({ action: 'retry' }).then(function (r) {
        D.busy = ''; k.toast(T('Зарегистрировано: ', 'ثبت شد: ') + (r.registered || 0) + (r.left ? T(' · осталось ', ' · مانده ') + r.left : '')); load();
      }, function (er) { D.busy = ''; draw(); k.fail(er); });
    }
  }, true);

  /* entry row on the admin's profile screen */
  function entry() {
    var k = K(); if (!k) return;
    var root = document.getElementById('app'), old = root.querySelector('.dv-entry');
    if (k.V.screen !== 'me' || !isAdmin()) { if (old) old.remove(); return; }
    var key = fa() ? 'fa' : 'ru';
    if (old && old.getAttribute('data-k') === key) return;
    if (old) old.remove();
    var html = '<div class="sec dv-entry" data-k="' + key + '"><div class="sec-h">' + T('Установка приложений', 'نصب اپ‌ها') + '</div><div class="group">' +
      '<button class="row" data-dv="open"><span class="ico" style="background:#1C1C1E;font-size:16px"></span><span class="row-in"><span class="row-t"><b>' + T('iPhone и аккаунты Apple', 'آیفون‌ها و حساب‌های اپل') + '</b><small>' + T('Пул аккаунтов, места, регистрация UDID', 'استخر حساب‌ها، جای خالی، ثبت UDID') + '</small></span><span class="chev">›</span></span></button></div></div>';
    var s1 = root.querySelector('.page > .sec');
    if (s1) s1.insertAdjacentHTML('afterend', html);
  }
  function start() {
    var app = document.getElementById('app'); if (!app) return setTimeout(start, 100);
    new MutationObserver(function () { entry(); }).observe(app, { childList: true });
    entry();
  }
  start();
})();
