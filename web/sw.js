/* ProfStudio offline support: the app opens instantly and the face scanner's models
   (16 MB) are downloaded once. The API and the photos themselves are never cached here. */
const V = 'ps-v34';
const SHELL = ['./', 'index.html', 'home.css', 'story.js', 'events.js', 'programme.js', 'home.js', 'today.js', 'caption.js', 'welcome.js', 'nav.js', 'sticker.html', 'sticker.js', 'course.html', 'course.js', 'group.html', 'group.js', 'design.html', 'design.css', 'design.js', 'img/home/lockup.svg', 'img/home/lockup-yellow.svg', 'img/home/quilt-find.svg', 'img/home/quilt-highlights.svg', 'img/home/quilt-assets.svg', 'studio.html', 'app.css', 'app.js', 'scan.js', 'zip.js', 'i18n.js', 'media.js', 'outro.js', 'assets.js',
  'img/profcon-30.png', 'img/profcon-30-white.png', 'img/qr-register.svg', 'img/renai-msm-white.svg', 'img/dp-switch.webp',
  'img/mark.svg', 'img/mark-mono.svg', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k !== 'ps-models' && k !== 'ps-hand').map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (same && url.pathname.startsWith('/api/')) return;
  if (same && url.pathname.startsWith('/kit/')) return;    // the designers' files: big, and only for downloading
  if (url.pathname.endsWith('.mp4')) return;              // iPhones ask for video in ranges: leave that to the browser
  // big files that never change: cache first
  if ((same && /\/(models|fonts)\//.test(url.pathname)) || url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open('ps-models').then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  // the app itself: always try the network first, fall back to the copy when offline
  if (same) {
    // always revalidate with the server, so a new version shows up on the next load
    const net = req.mode === 'navigate' ? fetch(req) : fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
    e.respondWith(net.then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(V).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('studio.html'))));
  }
});
