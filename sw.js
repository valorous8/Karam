// Service Worker لبرنامج Galaxy
// الطريقة: "الشبكة أولاً" — إذا في إنترنت بيجيب أحدث نسخة دائماً ويحفظها،
// وإذا ما في إنترنت بيفتح آخر نسخة محفوظة.
const CACHE = 'galaxy-v4';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './startup.mp3',
  './exit.mp3',
  './notify.mp3',
  './success.mp3',
  './gx-extras.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(CORE.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // طلبات الترخيص (POST) ما بتنحفظ
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;        // السيرفر والمكتبات الخارجية: مباشرة

  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))
          .then((r) => r || new Response('', { status: 504 }))
      )
  );
});
