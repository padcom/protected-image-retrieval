const RELOADED_KEY = 'reloaded-for-service-worker'

function waitForController(timeout) {
  if (navigator.serviceWorker.controller) return Promise.resolve()
  return new Promise(resolve => {
    navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true })
    setTimeout(resolve, timeout)
  })
}

// Answers the service worker whenever it needs the token for a request
function provideToken(getToken) {
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'get-token') event.ports[0].postMessage(getToken())
  })
  navigator.serviceWorker.startMessages()
}

// Resolves once the service worker controls this page, so that
// image requests made after that point carry the token.
// getToken is called for every protected request and returns the current token.
export async function startServiceWorker(getToken) {
  if (!navigator.serviceWorker) {
    throw new Error('Service workers need HTTPS or localhost')
  }

  provideToken(getToken)

  await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  await waitForController(1000)

  if (navigator.serviceWorker.controller) {
    sessionStorage.removeItem(RELOADED_KEY)
    return
  }

  // A hard reload (Shift+reload) bypasses the service worker for the lifetime
  // of the page. A normal reload brings it back; only try that once.
  if (!sessionStorage.getItem(RELOADED_KEY)) {
    sessionStorage.setItem(RELOADED_KEY, '1')
    location.reload()
    return new Promise(() => {})
  }

  sessionStorage.removeItem(RELOADED_KEY)
  throw new Error('The service worker does not control this page')
}
