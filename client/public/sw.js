const TOKEN_TIMEOUT = 1000

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

// Asks the page that made the request for the token. It is not kept here, because
// the browser may stop an idle worker at any time, which clears its variables.
// Resolves to undefined if there is no page to ask or it does not answer in time.
async function requestToken(clientId) {
  const client = clientId && await self.clients.get(clientId)
  if (!client) return undefined

  return new Promise(resolve => {
    const { port1, port2 } = new MessageChannel()
    const finish = token => {
      clearTimeout(timer)
      port1.close()
      resolve(token)
    }
    const timer = setTimeout(finish, TOKEN_TIMEOUT)
    port1.onmessage = event => finish(event.data)
    client.postMessage({ type: 'get-token' }, [port2])
  })
}

async function fetchWithToken(request, clientId) {
  // <img> requests use "no-cors" mode, which drops custom headers,
  // so send a new request instead of forwarding the original one
  const headers = new Headers(request.headers)
  const token = await requestToken(clientId)
  if (token) headers.set('token', token)
  return fetch(request.url, { headers, signal: request.signal })
}

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET') return
  if (url.origin !== location.origin || !url.pathname.startsWith('/files/')) return

  event.respondWith(fetchWithToken(request, event.clientId))
})
