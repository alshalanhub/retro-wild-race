// Offline copy. The build stamps VERSION, FIRST (the page that opens on his place, kept before anything else) and REST (the whole Atlas, fetched quietly afterwards).
// Another app on the same address (the game beside it) clears every store that is not its own when it updates, so missing files are fetched again at the next opening.
const VERSION = 'fa516-5374896ad8', FIRST = ["./","eye/ort.js","eye/worker.js","fonts/plex-ar-500.woff2","fonts/plex-ar-700.woff2","fonts/plex-la-500.woff2","fonts/plex-la-700.woff2","icons/icon-180.png","icons/icon-192.png","js/data.js","js/geo.js","js/icons.js","js/lock.js","manifest.webmanifest","near.bin","near.js","pinyin.txt","places.json","trade.js"], REST = ["app.css","full.html","geo.json","icons/icon-512.png","js/app.js","js/core.js","js/map.js","js/photo.js","js/plan.js","js/scene.js","js/store.js","js/talk.js","js/theme.js","js/views.js","vault.bin"];
const fresh = f => new Request(f, { cache: 'reload' }), heal = async c => { const have = new Set((await c.keys()).map(r => new URL(r.url).pathname)), lost = [...FIRST, ...REST].filter(f => !have.has(new URL(f, location).pathname)); for (const f of lost) await c.add(fresh(f)).catch(() => { }); };
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FIRST.map(fresh))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(n => n.startsWith('fa516-') && n !== VERSION && !n.startsWith('fa516-eye')); await Promise.all(old.map(n => caches.delete(n))); await self.clients.claim();
  if (old.length) for (const w of await self.clients.matchAll({ type: 'window' })) if (!/full\.html/.test(w.url)) w.navigate?.('./?new').catch(() => { }); // an older copy is on the screen: show him the new one now, not the next time
})()));
self.addEventListener('message', e => { if (e.data === 'fill') e.waitUntil(caches.open(VERSION).then(heal)); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  const nav = e.request.mode === 'navigate', store = caches.open(VERSION);
  e.respondWith(store.then(async c => (await c.match(nav ? /full\.html$/.test(u.pathname) ? 'full.html' : './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
