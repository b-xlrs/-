const VERSION = 'anamuslim-v2';
const SHELL = [
  './', 'index.html', 'css/style.css', 'css/fonts.css', 'js/app.js', 'js/scene.js', 'js/lib/adhan.umd.min.js',
  'fonts/amiri-quran-arabic-400-normal.woff2', 'fonts/amiri-quran-latin-400-normal.woff2',
  'data/pages.json', 'data/quran.json', 'data/adhkar.json', 'data/quiz/metadata.js', 'data/quiz/tajweed.json', 'manifest.webmanifest', 'icons/icon.svg', 'assets/img/eagle-gold.svg', 'assets/img/eagle-green.svg', 'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', e => {
  /* one failed file must not fail the whole install; the Quran (1.3MB) and
     adhkar data are precached here so the app works fully offline after the
     first visit with internet */
  e.waitUntil(caches.open(VERSION).then(c => Promise.allSettled(SHELL.map(u => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // app files: code is network-first (updates show immediately), big static data is cache-first
  if (url.origin === location.origin) {
    const isCode = req.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
    e.respondWith(caches.open(VERSION).then(async c => {
      if (isCode) {
        // network first, but never wait long: a slow connection must not freeze the app
        const hit = await c.match(req, { ignoreSearch: true });
        const net = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
        const first = await Promise.race([net, new Promise(res => setTimeout(() => res(hit || null), hit ? 2500 : 15000))]);
        if (first) return first;
        return (await net) || hit || (await c.match('index.html'));
      }
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  }
  // adhan audio (cdn.aladhan.com): stale-while-revalidate, so a chosen adhan plays instantly the second time
  if (url.hostname === 'cdn.aladhan.com') {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }

  // landmark photos (Wikimedia): cache-first, capped at ~12 images (oldest first)
  if ((url.hostname === 'upload.wikimedia.org' || url.hostname === 'thumb.wikimedia.org' || url.hostname === 'commons.wikimedia.org') && req.destination === 'image') {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r.ok || r.type === 'opaque') {
          await c.put(req, r.clone());
          const keys = await c.keys();
          const imgs = keys.filter(k => { const u = new URL(k.url); return u.hostname === 'upload.wikimedia.org' || u.hostname === 'thumb.wikimedia.org' || u.hostname === 'commons.wikimedia.org'; });
          for (const k of imgs.slice(0, Math.max(0, imgs.length - 12))) await c.delete(k);
        }
        return r;
      } catch { return hit || Response.error(); }
    }));
    return;
  }

  // everything else (Quran audio) goes straight to the network
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    if (list.length) return list[0].focus();
    return self.clients.openWindow('./');
  }));
});
