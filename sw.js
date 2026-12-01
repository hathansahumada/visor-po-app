// Service worker de la app Visor PO
// - No guarda copias del visor (siempre se muestra lo último publicado).
// - Recibe las notificaciones de fallas de red (push) y pone el punto rojo en el ícono.
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (e) {
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(function () {
      return new Response('<meta charset="utf-8"><body style="background:#0b1530;color:#dbe6ff;font:16px Arial;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center">Sin conexión a internet.<br>Abre de nuevo la app cuando vuelva la señal.</body>',
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }));
  }
});

// ---------- notificación push (la manda el PC remoto con avisar_push.js) ----------
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  var titulo = d.title || 'Visor PO';
  var op = {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'badge-96.png',
    tag: d.tag || 'vpo',
    renotify: true,
    requireInteraction: true,
    vibrate: [300, 150, 300, 150, 600],
    data: { url: d.url || self.registration.scope }
  };
  e.waitUntil(Promise.all([
    self.registration.showNotification(titulo, op),
    // punto rojo / número en el ícono (donde el celular lo permita)
    (self.navigator && self.navigator.setAppBadge) ? self.navigator.setAppBadge(1).catch(function () {}) : Promise.resolve()
  ]));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if (cs[i].url.indexOf(self.registration.scope) === 0 && 'focus' in cs[i]) return cs[i].focus(); }
    return self.clients.openWindow(url);
  }));
});
