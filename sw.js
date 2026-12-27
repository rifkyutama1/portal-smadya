// Naikkan versi bila ingin membuang semua cache lama
const CACHE = 'smadya-v2';
const CDN_CACHE = 'smadya-cdn-v2';
const MAKS_CDN = 30; // batas file luar (font, Tailwind) yang disimpan
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
const CDN = ['cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const SHELL_URL = SHELL.map(p => new URL(p, self.location).href);

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
));

// Saat versi baru aktif: hapus cache SMADYA versi lama
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('smadya-') && n !== CACHE && n !== CDN_CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim())
));

// Hapus file CDN paling lama bila melebihi batas
async function simpan(nama, kunci, res) {
  const c = await caches.open(nama);
  await c.put(kunci, res);
  if (nama !== CDN_CACHE) return;
  const keys = await c.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAKS_CDN)).map(k => c.delete(k)));
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  const lokal = url.origin === location.origin;
  // Data akademik (Apps Script) tidak pernah disimpan di cache
  if (req.method !== 'GET' || (!lokal && !CDN.includes(url.hostname))) return;
  // Tanpa ?query, supaya file yang sama tidak tersimpan berkali-kali
  const kunci = lokal ? url.origin + url.pathname : req.url;
  e.respondWith(fetch(req).then(res => {
    const boleh = lokal ? res.ok && SHELL_URL.includes(kunci) : res.ok || res.type === 'opaque';
    if (boleh) e.waitUntil(simpan(lokal ? CACHE : CDN_CACHE, kunci, res.clone()));
    return res;
  }).catch(async () =>
    (await caches.match(kunci)) || (req.mode === 'navigate' ? await caches.match('index.html') : null) || Response.error()
  ));
});
