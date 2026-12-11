/* 會考準備器 service worker：程式外殼預先快取，依版本快取分科題庫與裁切附圖。 */
const VERSION = 'v21';
const SCOPE = new URL(self.registration.scope);
const PREFIX = `taiwan-cap:${SCOPE.pathname}:`;
const SHELL_PREFIX = `${PREFIX}shell-`;
const SHELL = `${SHELL_PREFIX}${VERSION}`, DATA = `${PREFIX}data`, FIG = `${PREFIX}fig`;
const SHELL_FILES = ['./', 'index.html', 'app.css', 'app.js', 'fun.js', 'fonts/wenkai-Regular.woff2', 'fonts/wenkai-Bold.woff2', 'listening.js', 'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
const DATA_INDEX = 'data/index.json';

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(f => new Request(f, { cache: 'reload' })))),
    caches.open(DATA).then(c => c.add(new Request(new URL(DATA_INDEX, SCOPE), { cache: 'reload' }))),
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => (k.startsWith(SHELL_PREFIX) && k !== SHELL) || k.startsWith('taiwan-cap-shell-')).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) await cache.put(req, res.clone());
  return res;
}

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== SCOPE.origin || !u.pathname.startsWith(SCOPE.pathname)) return;
  const rel = u.pathname.slice(SCOPE.pathname.length);
  if (rel.startsWith('originals/')) return;
  if (rel === DATA_INDEX) return e.respondWith(networkFirst(e.request, DATA));
  if (rel.startsWith('data/')) return e.respondWith(cacheFirst(e.request, DATA));
  if (rel.startsWith('fig/')) return e.respondWith(cacheFirst(e.request, FIG));
  e.respondWith(cacheFirst(e.request, SHELL));
});
