/* Ковчег Партнёр — статус ссылки App Store и уведомления разработчику в Telegram.
   Блоки добавляются поверх уже отрисованных экранов «Приложение» и «Профиль». */
(function () {
  var st = {}, tgLinked = null, busy = false, lastLoad = 0;
  function K() { return window.KP; }
  function fa() { try { return localStorage.getItem('kovcheg-lang') === 'fa'; } catch (e) { return false; } }
  function T(ru, f) { return fa() ? f : ru; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var CC = { ru: ['России', 'روسیه'], us: ['США', 'آمریکا'], kz: ['Казахстана', 'قزاقستان'], by: ['Беларуси', 'بلاروس'], am: ['Армении', 'ارمنستان'], ae: ['ОАЭ', 'امارات'], tr: ['Турции', 'ترکیه'], ge: ['Грузии', 'گرجستان'] };
  function cname(c) { var x = CC[c]; return x ? T(x[0], x[1]) : (c || '').toUpperCase(); }

  function load(force) {
    var k = K(); if (!k || !k.S.user || busy) return;
    if (!force && Date.now() - lastLoad < 15000) return;
    busy = true; lastLoad = Date.now();
    k.sb.from('apps').select('id,appstore,as_status,as_checked_at,as_country,as_name').eq('owner', k.S.user.id).then(function (r) {
      busy = false; if (r.error) return;
      (r.data || []).forEach(function (a) { st[a.id] = a; }); paint();
    }, function () { busy = false; });
  }
  function loadTg() {
    var k = K(); if (!k || !k.S.user) return;
    k.sb.functions.invoke('tg-login', { body: { action: 'dev_status' } }).then(function (r) { if (r.data) { tgLinked = !!r.data.linked; paint(); } });
  }

  function statusBox(a) {
    var s = st[a.id]; if (!s || !s.appstore) return '';
    var col, ico, head, sub;
    if (s.as_status === 'ok') { col = '#34C759'; ico = '✓'; head = T('Доступно в App Store', 'در App Store موجود است'); sub = (s.as_name ? '«' + esc(s.as_name) + '» · ' : '') + T('App Store ', 'App Store ') + esc(cname(s.as_country)); }
    else if (s.as_status === 'gone') { col = '#FF3B30'; ico = '!'; head = T('Нет в App Store по вашей ссылке', 'با لینک شما در App Store پیدا نشد'); sub = T('Приложение удалено или ссылка неверна. Обновите ссылку ниже.', 'اپ حذف شده یا لینک اشتباه است. لینک را پایین‌تر به‌روز کنید.'); }
    else { col = '#8E8E93'; ico = '…'; head = T('Проверяем ссылку…', 'در حال بررسی لینک…'); sub = T('Обычно это занимает несколько секунд.', 'معمولاً چند ثانیه طول می‌کشد.'); }
    var when = s.as_checked_at ? T('Проверено: ', 'بررسی: ') + new Date(s.as_checked_at).toLocaleString(fa() ? 'fa-IR' : 'ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    return '<div class="sec dw-as" data-dwid="' + a.id + '|' + s.as_status + '|' + s.as_checked_at + '|' + (fa() ? 1 : 0) + '"><div class="sec-h">' + T('Проверка App Store', 'بررسی App Store') + '</div><div class="group">' +
      '<div class="row" style="cursor:default"><span class="ico" style="background:' + col + ';color:#fff;font-weight:700;font-size:17px">' + ico + '</span><span class="row-in"><span class="row-t"><b>' + head + '</b><small>' + sub + (when ? '<br>' + when : '') + '</small></span></span></div>' +
      '<button class="row" data-dw="recheck" data-id="' + a.id + '"><span class="row-in"><span class="row-t"><b style="color:#007AFF">' + T('Проверить сейчас', 'همین الان بررسی کن') + '</b></span></span></button></div>' +
      '<div class="sec-f">' + T('Мы проверяем именно вашу ссылку каждый час. Если приложение исчезнет, вы получите уведомление.', 'همین لینک شما هر ساعت بررسی می‌شود. اگر اپ حذف شود، به شما اطلاع داده می‌شود.') + '</div></div>';
  }
  function tgBox() {
    if (tgLinked === null) return '';
    var head = tgLinked ? T('Telegram подключён', 'تلگرام وصل است') : T('Подключить Telegram', 'اتصال تلگرام');
    var sub = tgLinked ? T('Сюда придёт сообщение, если приложение удалят из App Store', 'اگر اپ از App Store حذف شود، پیام می‌آید') : T('Уведомления, если приложение удалят из App Store', 'اعلان در صورت حذف اپ از App Store');
    return '<div class="sec dw-tg" data-dwid="' + tgLinked + (fa() ? 1 : 0) + '"><div class="sec-h">' + T('Уведомления', 'اعلان‌ها') + '</div><div class="group">' +
      '<button class="row" data-dw="' + (tgLinked ? 'tgoff' : 'tglink') + '"><span class="ico" style="background:#229ED9;color:#fff;font-size:16px">✈</span><span class="row-in"><span class="row-t"><b>' + head + '</b><small>' + sub + '</small></span>' +
      (tgLinked ? '<span class="val" style="color:#FF3B30;font-size:15px">' + T('Отключить', 'قطع') + '</span>' : '') + '</span></button></div></div>';
  }

  /* ---------- Витрина: фон «Приложения дня» (только админ) ---------- */
  var heroImg = null, heroBusy = false;
  function loadHero() {
    var k = K(); if (!k) return;
    k.sb.from('showcase').select('image_url').eq('slot', 'hero').maybeSingle().then(function (r) { heroImg = (r.data && r.data.image_url) || ''; paint(); });
  }
  function heroBox() {
    if (heroImg === null) return '';
    var prev = heroImg ? '<div style="height:150px;background:linear-gradient(to top,rgba(0,0,0,.55),rgba(0,0,0,0) 60%),url(\'' + esc(heroImg) + '\') center/cover;border-radius:12px 12px 0 0"></div>' : '';
    return '<div class="sec dw-hero" data-dwid="' + esc(heroImg) + (heroBusy ? 'b' : '') + (fa() ? 1 : 0) + '"><div class="sec-h">' + T('Фон приложения дня', 'پس‌زمینه اپ روز') + '</div><div class="group">' + prev +
      '<label class="row" style="cursor:pointer"><input type="file" accept="image/*" data-dwfile="hero" style="display:none"><span class="row-in"><span class="row-t"><b style="color:#007AFF">' + (heroBusy ? T('Загрузка…', 'در حال آپلود…') : heroImg ? T('Заменить фото', 'عوض کردن عکس') : T('Загрузить фото', 'آپلود عکس')) + '</b></span></span></label>' +
      (heroImg ? '<button class="row" data-dw="heroclr"><span class="row-in"><span class="row-t"><b style="color:#FF3B30">' + T('Убрать фото', 'حذف عکس') + '</b></span></span></button>' : '') + '</div>' +
      '<div class="sec-f">' + T('Без фото фон будет цветом приложения. Лучше горизонтальное фото, 1200×750 или больше.', 'بدون عکس، پس‌زمینه رنگ خود اپ است. عکس افقی، ۱۲۰۰×۷۵۰ یا بزرگ‌تر بهتر است.') + '</div></div>';
  }
  function setHero(url) {
    var k = K();
    return k.sb.from('showcase').update({ image_url: url || null }).eq('slot', 'hero').then(function (r) {
      heroBusy = false; if (r.error) { paint(); return k.fail(r.error); }
      heroImg = url || ''; paint(); k.toast(url ? T('Фон сохранён', 'پس‌زمینه ذخیره شد') : T('Фон убран', 'پس‌زمینه حذف شد'));
    });
  }
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t || t.getAttribute('data-dwfile') !== 'hero' || !t.files || !t.files[0]) return;
    e.stopPropagation();
    var k = K(); heroBusy = true; paint();
    k.readImg(t.files[0], function (im) {
      var w = Math.min(1400, im.width), h = Math.round(im.height * w / im.width);
      var c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h);
      k.canvasBlob(c, 0.85).then(function (b) { return k.putImg('showcase', 'hero', b); }).then(setHero).catch(function (er) { heroBusy = false; paint(); k.fail(er); });
    });
  }, true);

  /* ---------- Язык: фарси только для администратора ---------- */
  var gcss = document.createElement('style');
  gcss.textContent = '#lang-sw{display:none!important}html.dw-admin #lang-sw{display:flex!important}';
  document.head.appendChild(gcss);
  function isRtl() { return document.documentElement.getAttribute('dir') === 'rtl'; }
  function forceRu() { try { localStorage.setItem('kovcheg-lang', 'ru'); } catch (e) {} location.reload(); }
  var wasAdmin = false; try { wasAdmin = localStorage.getItem('kovcheg-admin') === '1'; } catch (e) {}
  if (wasAdmin) document.documentElement.classList.add('dw-admin');
  else if (isRtl()) forceRu();
  function gate() {
    var k = K(); if (!k || !k.S.user || !k.S.profile || !('is_admin' in k.S.profile)) return;
    if (k.S.profile.is_admin) { document.documentElement.classList.add('dw-admin'); try { localStorage.setItem('kovcheg-admin', '1'); } catch (e) {} }
    else { document.documentElement.classList.remove('dw-admin'); try { localStorage.removeItem('kovcheg-admin'); } catch (e) {} if (isRtl()) forceRu(); }
  }

  var painting = false;
  function paint() {
    var k = K(); if (!k || painting) return; painting = true;
    try {
      var root = document.getElementById('app');
      var scr = k.V.screen;
      if (scr === 'app' && k.V.appId) {
        var a = { id: k.V.appId }, html = statusBox(a), old = root.querySelector('.dw-as');
        var key = html && (html.match(/data-dwid="([^"]+)"/) || [])[1];
        if (old && old.getAttribute('data-dwid') === key) { /* up to date */ }
        else {
          if (old) old.remove();
          if (html) {
            var secs = root.querySelectorAll('.page > .sec'), anchor = null;
            for (var i = 0; i < secs.length; i++) if (secs[i].querySelector('[data-a="sheet"], .sec-f') && /App Store|Способы|روش/.test(secs[i].textContent)) { anchor = secs[i]; break; }
            anchor = anchor || secs[1] || secs[0];
            if (anchor) anchor.insertAdjacentHTML('beforebegin', html);
          }
        }
      } else if (scr === 'vit') {
        var h3 = heroBox(), o3 = root.querySelector('.dw-hero'), k3 = h3 && (h3.match(/data-dwid="([^"]*)"/) || [])[1];
        if (!(o3 && o3.getAttribute('data-dwid') === k3)) {
          if (o3) o3.remove();
          var hp = root.querySelector('[data-m="hero"]'), hs = hp && hp.closest('.sec');
          if (h3 && hs) hs.insertAdjacentHTML('afterend', h3);
        }
      } else if (scr === 'me') {
        var h2 = tgBox(), o2 = root.querySelector('.dw-tg'), k2 = h2 && (h2.match(/data-dwid="([^"]+)"/) || [])[1];
        if (!(o2 && o2.getAttribute('data-dwid') === k2)) {
          if (o2) o2.remove();
          var s1 = root.querySelector('.page > .sec');
          if (h2 && s1) s1.insertAdjacentHTML('afterend', h2);
        }
      }
    } finally { painting = false; }
  }

  var lastScr = '';
  function onRender() {
    var k = K(); if (!k || painting) return;
    gate();
    var scr = k.V.screen + ':' + (k.V.appId || '');
    if (scr !== lastScr) { lastScr = scr; if (k.V.screen === 'app') load(true); if (k.V.screen === 'me') loadTg(); if (k.V.screen === 'vit') loadHero(); }
    paint();
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-dw]'); if (!el) return;
    e.preventDefault(); e.stopPropagation();
    var k = K(), a = el.getAttribute('data-dw');
    if (a === 'recheck') {
      var id = el.getAttribute('data-id'); if (st[id]) st[id].as_status = 'unknown'; paint();
      k.sb.functions.invoke('appstore-monitor', { body: { app_id: id } }).then(function () { load(true); }, function () { load(true); });
    } else if (a === 'tglink') {
      var w = window.open('', '_blank');
      k.sb.functions.invoke('tg-login', { body: { action: 'dev_link' } }).then(function (r) {
        if (r.data && r.data.url) { if (w) w.location = r.data.url; else location.href = r.data.url; }
        else { if (w) w.close(); k.toast(T('Не удалось открыть Telegram', 'باز کردن تلگرام ناموفق بود')); }
      });
      var n = 0, t = setInterval(function () { n++; loadTg(); if (tgLinked || n > 40) clearInterval(t); }, 3000);
    } else if (a === 'heroclr') {
      setHero('');
    } else if (a === 'tgoff') {
      k.sb.functions.invoke('tg-login', { body: { action: 'dev_unlink' } }).then(function () { tgLinked = false; paint(); });
    }
  }, true);

  // after a link is saved the server re-checks it; refresh a few seconds later
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-a]'); if (!el) return;
    if (/save|link|sheet/.test(el.getAttribute('data-a') || '')) { setTimeout(function () { load(true); }, 5000); setTimeout(function () { load(true); }, 12000); }
  }, false);

  function start() {
    var app = document.getElementById('app'); if (!app) return setTimeout(start, 100);
    new MutationObserver(onRender).observe(app, { childList: true });
    setInterval(function () { var k = K(); if (k && k.V.screen === 'app') load(false); }, 30000);
  }
  start();
})();
