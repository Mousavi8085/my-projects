/* «Где скачать» — фото на фоне «Приложения дня», если администратор его загрузил. */
(function () {
  var img = null;
  fetch('https://tfakhjzwxsvbcfuiqhrg.supabase.co/rest/v1/showcase?slot=eq.hero&select=image_url', { headers: { apikey: 'sb_publishable_7l563GFjobOZUWgx_ABTbw_E9lm4M3J' } })
    .then(function (r) { return r.json(); })
    .then(function (d) { img = (d && d[0] && d[0].image_url) || ''; paint(); })
    .catch(function () { img = ''; });
  function paint() {
    if (!img) return;
    var h = document.querySelector('.hero'); if (!h || h.getAttribute('data-bg') === img) return;
    h.setAttribute('data-bg', img);
    h.style.background = 'linear-gradient(to top,rgba(0,0,0,.72) 0%,rgba(0,0,0,.25) 55%,rgba(0,0,0,.05) 100%),url("' + img.replace(/"/g, '%22') + '") center/cover no-repeat';
  }
  function start() {
    var app = document.getElementById('app'); if (!app) return setTimeout(start, 100);
    new MutationObserver(paint).observe(app, { childList: true, subtree: true });
    paint();
  }
  start();
  var ip = document.createElement('script'); ip.src = '/iphone.js?v=1'; document.head.appendChild(ip);
})();
