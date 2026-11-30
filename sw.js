const CACHE_NAME = 'deutsch-a1-pro-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

// Cài đặt và lưu sẵn toàn bộ file lõi để học ngoại tuyến (Offline)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// Dọn bộ nhớ đệm phiên bản cũ khi cập nhật app
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Chiến lược: Bỏ qua API AI/TTS ngoài (luôn gọi mạng), ưu tiên mạng cho HTML và dự phòng Cache khi mất mạng
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Không cache các yêu cầu gọi Gemini API hoặc nguồn TTS trực tuyến
  if (
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('translate.google') ||
    url.origin !== self.location.origin
  ) {
    return;
  }

  // Với điều hướng trang (index.html): Network-first, mất mạng lấy từ Cache
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Với tài nguyên tĩnh (icon, manifest): Cache-first, tự cập nhật nền
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
