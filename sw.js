const V = 'majestic-v25';
const CORE = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png'];
async function clean(r) { return r.redirected ? new Response(await r.blob(), { status: 200, headers: r.headers }) : r; }
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    for (const u of CORE) { try { const r = await fetch(u, { cache: 'reload' }); if (r.ok) await c.put(u, await clean(r)); } catch (_) {} }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && !k.startsWith('majestic-sf')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).hostname === 'lichess.org') return;   /* live puzzles: never cache */
  if (new URL(req.url).pathname.includes('/stockfish/')) return;   /* the engine files are stored by the page itself */
  if (req.mode === 'navigate') {
    /* Open instantly from the saved copy; refresh it quietly in the background. */
    e.respondWith((async () => {
      const c = await caches.open(V), hit = (await c.match('./')) || (await c.match('index.html'));
      const upd = fetch(req).then(async r => { if (r && r.ok) await c.put('./', await clean(r.clone())); return r; });
      if (hit) { e.waitUntil(upd.catch(() => {})); return hit; }
      try { return await timeout(upd, 15000); } catch (_) { return Response.error(); }
    })());
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || timeout(fetch(req), 8000).then(r => {
    if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(V).then(c => c.put(req, cp)); }
    return r;
  })));
});
