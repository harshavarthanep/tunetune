/* Tune Tune service worker — keeps the app shell available offline.
   Bump CACHE when you change files so phones pick up the new version. */
const CACHE = 'tunetune-v1.1';
const META = 'tt-meta';   // when you last listened — for the gentle “your music misses you” reminder
const SHELL = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== META).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // music, radio and APIs always go to the network
  // newest version from the network, but never a long wait: on a weak signal the saved copy opens the app
  // after a few seconds and the fresh copy is saved in the background for next time
  const net = fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  e.respondWith(caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(saved => {
    const fallback = () => saved || caches.match('./index.html').then(r => r || Response.error());
    if (!saved) return net.catch(fallback);
    const slow = new Promise(res => setTimeout(() => res(saved), 2500));
    return Promise.race([net.then(r => (r.ok ? r : saved)).catch(fallback), slow]);
  }));
  e.waitUntil(net.catch(() => { }));
});

/* Gentle reminders on the web (Chrome / Edge with Tune Tune installed — Android, Windows, Mac, Linux).
   The browser wakes this worker now and then; if you haven't listened for the number of days set in Settings,
   it shows one reminder, then at most one more later. Opening Tune Tune resets it. iPhone/iPad web apps can't do this. */
self.addEventListener('periodicsync', e => { if (e.tag === 'tt-remind') e.waitUntil(remind()); });
async function remind() {
  try {
    const c = await caches.open(META), r = await c.match('./__tt_meta'); if (!r) return;
    const m = await r.json(); if (!m || !m.days || !m.last) return;
    const sent = m.sent || 0, away = Date.now() - m.last, due = sent === 0 ? m.days * 864e5 : sent === 1 ? (m.days * 2 + 1) * 864e5 : Infinity;
    if (away < due) return;
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (open.some(w => w.visibilityState === 'visible')) return;
    const first = sent === 0;
    await self.registration.showNotification(first ? (m.name ? `${m.name}, your music misses you 🎧` : 'Your music misses you 🎧') : 'Fresh music is waiting 🎶', {
      body: first && m.title ? `Pick up where you left off — “${m.title}”` : 'New hits in your languages — one tap to play',
      icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'tt-remind', data: { url: first ? './?open=resume' : './' },
    });
    m.sent = sent + 1;
    await c.put('./__tt_meta', new Response(JSON.stringify(m), { headers: { 'content-type': 'application/json' } }));
  } catch (err) { }
}
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => x.url.startsWith(self.registration.scope));
    if (w) return w.focus().then(x => (x && x.navigate && url.includes('open=') ? x.navigate(url) : x)).catch(() => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  }));
});
