// sw.js - M3U Editor
const CACHE_NAME = 'm3u-editor-v4';

const APP_SHELL_URLS = [
  './',
  'index.html',
  'manifest.json',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/plyr/3.7.8/plyr.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/plyr/3.7.8/plyr.min.css'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(APP_SHELL_URLS.map((url) => cache.add(url).catch(() => {})))
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Only static files are cached. Streams, playlists and the proxy always use the network.
const isCacheable = (request) => {
  if (request.method !== 'GET' || request.headers.has('range')) return false;
  const url = new URL(request.url);
  if (url.pathname === '/proxy' || url.searchParams.has('url')) return false;
  if (/\.(m3u8?|ts|aac|mp3|m4s|mp4|mkv|flv)$/i.test(url.pathname)) return false;
  if (['audio', 'video', 'track'].includes(request.destination)) return false;
  return true;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  if (!isCacheable(request)) return;

  event.respondWith(
    caches.match(request).then((cached) =>
      cached ||
      fetch(request).then((response) => {
        if (response.ok || response.type === 'opaque') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
    )
  );
});
