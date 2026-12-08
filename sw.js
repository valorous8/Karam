// غيّر رقم الإصدار عند رفع نسخة جديدة من البرنامج
const VERSION = 'karam-v11';
const SHELL = ['./', './index.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
const SOUNDS = ['./startup.mp3', './notify.mp3', './success.mp3', './exit.mp3'];
const EXTERNAL = ['https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(SHELL);
    for (const u of SOUNDS) { try { await c.add(u); } catch (_) {} }
    for (const u of EXTERNAL) { try { await c.add(new Request(u, { mode: 'no-cors' })); } catch (_) {} }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // صفحة البرنامج: من الشبكة أولاً لتصل التحديثات، ومن الذاكرة بدون إنترنت
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        (await caches.open(VERSION)).put('./index.html', r.clone());
        return r;
      } catch (_) {
        return (await caches.match('./index.html')) || (await caches.match('./'));
      }
    })());
    return;
  }
  // باقي الملفات (الأيقونات، الخطوط، مكتبة الباركود): من الذاكرة أولاً
  e.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    try {
      const r = await fetch(req);
      if (r && (r.ok || r.type === 'opaque')) (await caches.open(VERSION)).put(req, r.clone());
      return r;
    } catch (_) { return hit || Response.error(); }
  })());
});
