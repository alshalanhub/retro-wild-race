// Offline copy of the whole Atlas. The build stamps VERSION and FILES.
// Another app on the same address (the game beside it) clears every store that is not its own when it updates, so missing files are fetched again at the next opening.
const VERSION = 'fa516-2d1b469657', FILES = ["./","app.css","fonts/plex-ar-500.woff2","fonts/plex-ar-700.woff2","fonts/plex-la-500.woff2","fonts/plex-la-700.woff2","geo.json","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","js/app.js","js/core.js","js/data.js","js/geo.js","js/icons.js","js/lock.js","js/map.js","js/photo.js","js/plan.js","js/scene.js","js/store.js","js/talk.js","js/theme.js","js/views.js","manifest.webmanifest","vault.bin"];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('fa516-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
const heal = async c => { const have = new Set((await c.keys()).map(r => new URL(r.url).pathname)), lost = FILES.filter(f => !have.has(new URL(f, location).pathname)); if (lost.length) await c.addAll(lost.map(f => new Request(f, { cache: 'reload' }))).catch(() => { }); };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  const nav = e.request.mode === 'navigate', store = caches.open(VERSION); if (nav) e.waitUntil(store.then(heal));
  e.respondWith(store.then(async c => (await c.match(nav ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
