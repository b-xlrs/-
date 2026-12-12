const VERSION = 'noor-v16';
const SHELL = [
  './', 'index.html', 'css/style.css', 'css/fonts.css', 'js/app.js', 'js/scene.js', 'js/lib/adhan.umd.min.js',
  'fonts/reem-kufi-arabic-500-normal.woff2', 'fonts/reem-kufi-arabic-600-normal.woff2', 'fonts/reem-kufi-latin-400-normal.woff2',
  'fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2', 'fonts/ibm-plex-sans-arabic-arabic-500-normal.woff2', 'fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2',
  'fonts/ibm-plex-sans-arabic-latin-400-normal.woff2', 'fonts/ibm-plex-sans-arabic-latin-500-normal.woff2', 'fonts/ibm-plex-sans-arabic-latin-600-normal.woff2',
  'fonts/amiri-quran-arabic-400-normal.woff2', 'fonts/amiri-quran-latin-400-normal.woff2',
  'data/quran.json', 'data/pages.json', 'data/adhkar.json', 'manifest.webmanifest', 'icons/icon.svg', 'assets/img/eagle-gold.svg', 'assets/img/eagle-green.svg', 'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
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

  // fonts: stale-while-revalidate
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }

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
  // everything else (Quran audio) goes straight to the network
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    if (list.length) return list[0].focus();
    return self.clients.openWindow('./');
  }));
});
