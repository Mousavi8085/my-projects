/* Где скачать — подключение iPhone (UDID) для установки приложений.
   1) Кнопка «Подключить iPhone» → сервер создаёт сессию и отдаёт профиль .mobileconfig
   2) iPhone передаёт UDID → возврат сюда с ?udid=<token> → показываем статус регистрации */
(function () {
  var FN = 'https://tfakhjzwxsvbcfuiqhrg.supabase.co/functions/v1/udid';
  var KEY = 'sb_publishable_7l563GFjobOZUWgx_ABTbw_E9lm4M3J';
  var LS = 'gde-iphone';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function saved() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
  function save(o) { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) {} }
  function bearer() {
    try { var s = JSON.parse(localStorage.getItem('gde-auth') || 'null'); return (s && (s.access_token || (s.currentSession && s.currentSession.access_token))) || KEY; } catch (e) { return KEY; }
  }
  function api(body) {
    return fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + bearer() }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }
  var isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = window.navigator.standalone === true;

  var css = document.createElement('style');
  css.textContent = '#ip-bg{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:40;display:flex;align-items:flex-end;justify-content:center}' +
    '#ip-bg .sheet{max-height:92vh;overflow-y:auto}' +
    '.ip-steps{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:10px;font-size:15px;line-height:1.4}' +
    '.ip-steps li{display:flex;gap:10px;align-items:flex-start}.ip-steps i{font-style:normal;flex-shrink:0;width:24px;height:24px;border-radius:99px;background:#007AFF;color:#fff;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center}' +
    '.ip-big{width:72px;height:72px;border-radius:99px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:34px;font-weight:700;margin:0 auto}' +
    '.ip-spin{width:34px;height:34px;border:3px solid rgba(0,122,255,.2);border-top-color:#007AFF;border-radius:99px;animation:ipr 1s linear infinite;margin:0 auto}@keyframes ipr{to{transform:rotate(360deg)}}';
  document.head.appendChild(css);

  var M = { open: false, mode: 'intro', st: null, busy: false, err: '', timer: null };
  var el = null;
  function close() { M.open = false; if (M.timer) { clearInterval(M.timer); M.timer = null; } if (el) { el.remove(); el = null; } }

  function body() {
    if (M.mode === 'intro') {
      var warn = !isIOS ? '<div class="note"><div style="font-size:14px;line-height:1.4">Откройте этот сайт на iPhone в Safari — подключить можно только сам iPhone.</div></div>'
        : standalone ? '<div class="note"><div style="font-size:14px;line-height:1.4">Профиль скачивается только в Safari. Если ничего не произошло, откройте сайт в Safari и нажмите кнопку там.</div></div>' : '';
      return '<h2 class="h2" style="font-size:24px">Подключить iPhone</h2>' +
        '<p style="margin:0;color:var(--sub);font-size:16px;line-height:1.45">Чтобы устанавливать приложения напрямую, мы регистрируем ваш iPhone по его идентификатору (UDID). Это занимает минуту.</p>' +
        '<ul class="ip-steps"><li><i>1</i>Нажмите «Скачать профиль» и разрешите загрузку</li><li><i>2</i>Откройте «Настройки» → «Профиль загружен» → «Установить»</li><li><i>3</i>iPhone вернёт вас сюда — регистрация пройдёт автоматически</li></ul>' +
        '<p class="fine" style="margin:0">Профиль только передаёт модель, версию iOS, серийный номер и UDID. Он ничего не устанавливает и сам удаляется после передачи.</p>' + warn +
        (M.err ? '<p style="margin:0;color:#FF3B30;font-size:14px">' + esc(M.err) + '</p>' : '') +
        '<button class="btn" data-ip="go"' + (M.busy || !isIOS ? ' disabled' : '') + '>' + (M.busy ? 'Готовим профиль…' : 'Скачать профиль') + '</button>' +
        '<button class="btn plain" data-ip="close">Не сейчас</button>';
    }
    var s = M.st || {}, st = s.status;
    var dev = s.name || s.product ? '<div style="text-align:center;color:var(--sub);font-size:15px">' + esc(s.name || '') + (s.product ? ' · ' + esc(s.product) : '') + (s.tail ? ' · …' + esc(s.tail) : '') + '</div>' : '';
    if (st === 'registered') return '<div class="ip-big" style="background:#34C759">✓</div><h2 class="h2" style="font-size:24px;text-align:center">iPhone подключён</h2>' + dev +
      '<p style="margin:0;color:var(--sub);font-size:16px;line-height:1.45;text-align:center">Устройство зарегистрировано. Установка приложений напрямую появится здесь в ближайшее время — мы сообщим.</p>' +
      '<button class="btn" data-ip="close">Готово</button>';
    if (st === 'no_slots' || st === 'pending' || st === 'failed') return '<div class="ip-big" style="background:' + (st === 'failed' ? '#FF3B30' : '#FF9500') + '">' + (st === 'failed' ? '!' : '…') + '</div>' +
      '<h2 class="h2" style="font-size:24px;text-align:center">' + (st === 'failed' ? 'Не удалось зарегистрировать' : 'iPhone в очереди') + '</h2>' + dev +
      '<p style="margin:0;color:var(--sub);font-size:16px;line-height:1.45;text-align:center">' + (st === 'failed' ? 'Мы получили данные iPhone, но регистрация не прошла. Мы уже разбираемся — повторять ничего не нужно.' : 'Данные iPhone получены. Регистрация завершится автоматически, как только освободится место, — повторять ничего не нужно.') + '</p>' +
      '<button class="btn" data-ip="close">Понятно</button>';
    if (st === 'error' || st === 'expired' || st === 'unknown') return '<div class="ip-big" style="background:#FF3B30">!</div><h2 class="h2" style="font-size:24px;text-align:center">' + (st === 'expired' ? 'Ссылка устарела' : 'Что-то пошло не так') + '</h2>' +
      '<p style="margin:0;color:var(--sub);font-size:16px;line-height:1.45;text-align:center">Попробуйте ещё раз — это займёт минуту.</p>' +
      '<button class="btn" data-ip="again">Подключить заново</button><button class="btn plain" data-ip="close">Закрыть</button>';
    return '<div class="ip-spin"></div><h2 class="h2" style="font-size:22px;text-align:center">Регистрируем iPhone…</h2>' + dev +
      '<p style="margin:0;color:var(--sub);font-size:16px;line-height:1.45;text-align:center">Если вы ещё не установили профиль, откройте «Настройки» → «Профиль загружен» → «Установить».</p>' +
      '<button class="btn plain" data-ip="close">Закрыть</button>';
  }
  function draw() {
    if (!M.open) return;
    if (!el) { el = document.createElement('div'); el.id = 'ip-bg'; document.body.appendChild(el); }
    el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + body() + '</div>';
  }
  function open(mode) { M.open = true; M.mode = mode || 'intro'; M.err = ''; draw(); }

  function poll(token) {
    var n = 0;
    function tick() {
      api({ action: 'status', token: token }).then(function (r) {
        M.st = r; var sv = saved() || {}; sv.token = token; sv.status = r.status; if (r.product) sv.product = r.product; if (r.name) sv.name = r.name; save(sv);
        draw(); refreshEntries();
        if (r.status === 'registered' || r.status === 'failed' || r.status === 'unknown' || ++n > 40) { clearInterval(M.timer); M.timer = null; }
      }).catch(function () { if (++n > 40) { clearInterval(M.timer); M.timer = null; } });
    }
    if (M.timer) clearInterval(M.timer);
    tick(); M.timer = setInterval(tick, 2500);
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ip]');
    if (!b) { if (el && e.target === el) close(); return; }
    e.preventDefault(); e.stopPropagation();
    var a = b.getAttribute('data-ip');
    if (a === 'close') return close();
    if (a === 'open' || a === 'again') return open('intro');
    if (a === 'status') { var sv = saved(); if (sv && sv.token) { open('status'); poll(sv.token); } else open('intro'); return; }
    if (a === 'go') {
      M.busy = true; draw();
      api({ action: 'start' }).then(function (r) {
        M.busy = false;
        if (!r.url) { M.err = 'Сервис временно недоступен. Попробуйте позже.'; return draw(); }
        save({ token: r.token, status: 'waiting' });
        M.mode = 'status'; M.st = { status: 'waiting' }; draw(); poll(r.token);
        location.href = r.url;
      }).catch(function () { M.busy = false; M.err = 'Нет соединения. Попробуйте ещё раз.'; draw(); });
    }
  }, true);

  /* entry points inside the catalog's own sheets */
  function entryHtml() {
    var sv = saved(), ok = sv && sv.status === 'registered', q = sv && /no_slots|pending|waiting/.test(sv.status || '');
    return '<button class="btn plain ip-entry" data-ip="' + (sv && sv.token ? 'status' : 'open') + '" data-k="' + (sv ? sv.status : '') + '" style="' + (ok ? 'color:#34C759' : '') + '">' +
      (ok ? '✓ iPhone подключён' + (sv.product ? ' · ' + esc(sv.product) : '') : q ? 'iPhone в очереди на регистрацию' : 'Подключить iPhone') + '</button>';
  }
  function refreshEntries() {
    var sheets = document.querySelectorAll('#app .sheet');
    for (var i = 0; i < sheets.length; i++) {
      var sh = sheets[i], old = sh.querySelector('.ip-entry'), sv = saved();
      var install = sh.querySelector('[data-a="waitlist"]'), acc = sh.querySelector('[data-a="logout"]');
      var anchor = install || acc; if (!anchor) { if (old) old.remove(); continue; }
      if (old && old.getAttribute('data-k') === String(sv ? sv.status : '')) continue;
      if (old) old.remove();
      anchor.insertAdjacentHTML('beforebegin', entryHtml());
      if (install) { var n = sh.querySelector('.ip-entry'); if (n && !(sv && sv.status === 'registered')) { n.className = 'btn ip-entry'; } }
    }
  }
  function start() {
    var app = document.getElementById('app'); if (!app) return setTimeout(start, 100);
    new MutationObserver(refreshEntries).observe(app, { childList: true, subtree: true });
    refreshEntries();
    var m = location.search.match(/[?&]udid=([A-Za-z0-9_-]+)/);
    if (m) {
      history.replaceState(null, '', location.pathname + location.hash);
      if (m[1] === 'error' || m[1] === 'expired') { M.st = { status: m[1] }; open('status'); }
      else { M.st = { status: 'waiting' }; open('status'); poll(m[1]); }
    }
  }
  start();
})();
