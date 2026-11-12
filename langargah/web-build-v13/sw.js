// Offline support: caches map tiles as they are viewed + the app shell.
const TILES = 'tiles-v1', SHELL = 'shell-v1'
const TILE_HOSTS = ['tile.openstreetmap.org', 'tiles.openseamap.org', 'gebco.net']
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (TILE_HOSTS.some((h) => url.hostname.endsWith(h))) {
    e.respondWith(caches.open(TILES).then(async (c) => {
      const hit = await c.match(req)
      if (hit) return hit
      try {
        const res = await fetch(req)
        if (res.ok || res.type === 'opaque') c.put(req, res.clone())
        return res
      } catch { return Response.error() }
    }))
  } else if (url.origin === location.origin) {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) caches.open(SHELL).then((c) => c.put(req, res.clone()))
      return res
    }).catch(() => caches.match(req).then((r) => r || caches.match('/index.html') || Response.error())))
  }
})

// ---- push notifications (chat messages)
self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data ? e.data.text() : '' } }
  e.waitUntil(self.registration.showNotification(d.title || 'لنگرگاه', {
    body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', tag: d.tag || 'msg', renotify: true, data: { url: d.url || '/' },
  }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus()
    return self.clients.openWindow((e.notification.data && e.notification.data.url) || '/')
  }))
})
// build 1794195277
