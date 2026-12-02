/* LAPORIN service worker
   - Halaman aplikasi: ambil dari internet lebih dulu (selalu versi terbaru). Bila tidak ada sinyal atau lebih dari
     4 detik, pakai salinan terakhir yang tersimpan, sehingga aplikasi tetap terbuka tanpa internet.
   - Pustaka dari CDN (Excel, ZIP, PDF, OCR) dan huruf: pakai salinan tersimpan, diperbarui diam-diam di belakang.
   - Panggilan ke server LAPORIN (Apps Script), login Google, dan pemeriksaan versi tidak pernah disimpan. */
const CACHE = 'laporin-v1';
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'manifest.webmanifest', 'icon-192.png'])).catch(() => { }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('laporin-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});

function simpan(req, res) { if (res && (res.ok || res.type === 'opaque')) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)).catch(() => { }); } return res; }

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.searchParams.has('cekversi')) return;
  if (req.mode === 'navigate' && url.origin === location.origin) {
    const kunci = new Request(url.origin + url.pathname);
    e.respondWith((async () => {
      const dariCache = async () => (await caches.match(kunci)) || (await caches.match('./'));
      const jaringan = fetch(req).then(r => simpan(kunci, r));
      const lambat = new Promise(ok => setTimeout(ok, 4000)).then(dariCache);
      try { const r = await Promise.race([jaringan, lambat.then(r => r || jaringan)]); if (r) return r; } catch (x) { }
      return (await dariCache()) || new Response('<h1>LAPORIN</h1><p>Tidak ada koneksi internet dan aplikasi belum pernah dibuka di perangkat ini.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    })());
    return;
  }
  if (CDN.test(req.url) || (url.origin === location.origin && /\.(png|webmanifest)$/.test(url.pathname))) {
    e.respondWith(caches.match(req).then(ada => { const baru = fetch(req).then(r => simpan(req, r)).catch(() => ada); return ada || baru; }));
  }
});
