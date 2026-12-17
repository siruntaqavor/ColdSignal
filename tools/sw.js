// Install a new shell for each build and cache the device's asset tier on demand.
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      await cache.addAll(shell)
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('relay-yard-') && key !== cacheName) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (
    request.method !== 'GET' ||
    url.origin !== location.origin ||
    !(
      url.pathname === '/' ||
      url.pathname.startsWith('/assets/') ||
      /\.(png|svg|webmanifest)$/.test(url.pathname)
    )
  )
    return
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      const previous = await cache.match(request)
      if (previous) return previous
      const response = await fetch(request)
      if (response.ok && !response.redirected)
        await cache.put(request, response.clone()).catch(() => {})
      return response
    })(),
  )
})
