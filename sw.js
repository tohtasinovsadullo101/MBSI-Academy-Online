const CACHE_NAME = 'smartquiz-offline-v3';
const CACHE_PREFIX = 'smartquiz-offline-';
const CORE_ASSETS = [
    './',
    './index.html',
    './style.css',
    './script.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(CORE_ASSETS))
            .catch(() => undefined)
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(
            keys
                .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
                .map((key) => caches.delete(key))
        );
        await self.clients.claim();
    })());
});

self.addEventListener('message', (event) => {
    if (event?.data?.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

async function networkFirst(request, { allowOpaque = false } = {}) {
    const cache = await caches.open(CACHE_NAME);
    try {
        const fresh = await fetch(request, { cache: 'no-store' });
        if (fresh && (fresh.ok || (allowOpaque && fresh.type === 'opaque'))) {
            cache.put(request, fresh.clone()).catch(() => undefined);
        }
        return fresh;
    } catch (error) {
        const cached = await cache.match(request);
        if (cached) return cached;
        throw error;
    }
}

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    const reqUrl = new URL(event.request.url);
    const isSameOrigin = reqUrl.origin === self.location.origin;
    const isHtmlNavigation =
        event.request.mode === 'navigate' ||
        event.request.headers.get('accept')?.includes('text/html');

    if (reqUrl.pathname.startsWith('/api/')) {
        event.respondWith(fetch(event.request));
        return;
    }

    if (isHtmlNavigation) {
        event.respondWith(networkFirst(event.request));
        return;
    }

    if (isSameOrigin) {
        event.respondWith(networkFirst(event.request));
        return;
    }

    event.respondWith(networkFirst(event.request, { allowOpaque: true }));
});
