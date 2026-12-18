const TOKEN = 'abcd1234'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET') return
  if (url.origin !== location.origin || !url.pathname.startsWith('/files/')) return

  // <img> requests use "no-cors" mode, which drops custom headers,
  // so send a new request instead of forwarding the original one
  const headers = new Headers(request.headers)
  headers.set('token', TOKEN)
  event.respondWith(fetch(url, { headers, signal: request.signal }))
})
