const CACHE_NAME = 'costsync-v4';
const ASSETS = [
  '/',
  '/index.html',
  '/dist/styles.css',
  '/dist/app.js',
  '/manifest.json',
  '/icons/add.svg',
  '/icons/calendar.svg',
  '/icons/edit.svg',
  '/icons/money.svg',
  '/icons/settings.svg',
  '/icons/trash-can.svg',
  '/icons/renew.svg',
  '/icons/cloud--offline.svg',
  '/fonts/IBMPlexSans-Regular.woff2',
  '/fonts/IBMPlexSans-Medium.woff2',
  '/fonts/IBMPlexSans-SemiBold.woff2'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => 
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((response) => 
      response || fetch(e.request).catch(() => caches.match('/index.html'))
    )
  );
});

self.addEventListener('sync', async (e) => {
  if (e.tag === 'sync-costs') {
    e.waitUntil(
      (async () => {
        const { processQueue } = await import('./js/sync.js');
        await processQueue();
      })()
    );
  }
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
