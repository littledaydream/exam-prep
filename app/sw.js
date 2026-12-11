/* 國考準備器 service worker：程式外殼預先快取，依版本快取題庫與圖片。 */
const VERSION = 'v20';
const SCOPE = new URL(self.registration.scope);
const PREFIX = `tnl-exam:${SCOPE.pathname}:`;
const SHELL_PREFIX = `${PREFIX}shell-`;
const SHELL = `${SHELL_PREFIX}${VERSION}`, DATA = `${PREFIX}data`, FIG = `${PREFIX}fig`;
const SHELL_FILES = ['./', 'index.html', 'app.css', 'fun.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
const DATA_INDEX = 'data/index.json';

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(f => new Request(f, { cache: 'reload' })))),
    caches.open(DATA).then(c => c.add(new Request(new URL(DATA_INDEX, SCOPE), { cache: 'reload' }))),
  ]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(SHELL_PREFIX) && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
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
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) await cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    if (req.mode === 'navigate') return cache.match('index.html');
    throw err;
  }
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  const p = url.pathname.slice(SCOPE.pathname.length);
  // index.json 先走網路（取得最新版本號），科目檔網址帶版本號，可放心用快取
  if (p === DATA_INDEX) e.respondWith(networkFirst(e.request, DATA));
  else if (p.startsWith('data/')) e.respondWith(cacheFirst(e.request, DATA));
  else if (p.startsWith('fig/')) e.respondWith(cacheFirst(e.request, FIG));
  else e.respondWith(networkFirst(e.request, SHELL));
});
