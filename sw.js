// Works offline: uses the network first so updates show up, and falls back to the saved copy.
const C = 'good-paper-4', FILES = ['./', 'app.css', 'pages.css', 'app.js', 'templates.js', 'data.js', 'paste.js', 'pdf.js', 'manifest.webmanifest', 'vendor/pdf-lib.min.js', 'vendor/fontkit.umd.min.js', 'icons/icon-192.png', 'fonts/archivox-b.ttf',
  ...['inter', 'figtree', 'lato', 'montserrat', 'serif4', 'garamond'].flatMap(f => ['r', 'b', 'i', 'bi'].map(s => `fonts/${f}-${s}.ttf`))];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('good-paper-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(fonts|vendor|icons)\//.test(u.pathname)) return e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
