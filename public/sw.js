// Service worker for the installable app shell. It keeps the shell and static
// assets available offline and never touches authenticated data.
const VERSION = 'ledger-v1'
const SHELL_CACHE = `${VERSION}-shell`
const ASSET_CACHE = `${VERSION}-assets`

const SHELL = [
  '/',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE)
      // A failing shell fetch must not block the update; the runtime handlers
      // fill in whatever is missing.
      await Promise.allSettled(SHELL.map((url) => cache.add(url)))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

// Same-origin GETs that carry a user's data or session must always go straight
// to the network, unchanged.
function bypass(url) {
  return url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin || bypass(url)) return

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE)
        try {
          const response = await fetch(request)
          if (response.ok && !response.redirected) {
            await cache.put('/', response.clone())
          }
          return response
        } catch {
          return (await cache.match('/')) || (await cache.match(request)) || Response.error()
        }
      })(),
    )
    return
  }

  // Static assets are served from the cache and refreshed in the background.
  event.respondWith(
    (async () => {
      const cache = await caches.open(ASSET_CACHE)
      const cached = await cache.match(request)
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone())
          return response
        })
        .catch(() => undefined)
      return cached || (await network) || Response.error()
    })(),
  )
})
