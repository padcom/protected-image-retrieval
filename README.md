# Protected image retrieval

A learning project that shows how to display an image in a plain `<img>` tag when
the server only hands it out to requests carrying a custom `token` header.

Browsers offer no way to add headers to `<img>` requests, so a service worker
intercepts them and adds the token.

## How it works

Four parts are involved. The first two run in the browser, but in separate
contexts: they share no variables and can only exchange messages.

| Part | Runs in | Role |
|---|---|---|
| App (`client/src/`) | Browser, page | Owns the token and displays the image |
| Service worker (`client/public/sw.js`) | Browser, background | Intercepts `/files/` requests and adds the token |
| Vite dev server (`client/vite.config.js`) | Node.js, port 5173 | Serves the client and proxies `/files` to the server |
| Express server (`server/index.js`) | Node.js, port 3000 | Checks the token and sends the file |

### 1. Startup: getting the worker in place

1. `index.html` loads `src/main.js`, which holds the token and calls
   `startServiceWorker(() => TOKEN)`. It passes a function rather than the value, so
   the app can later return a different token without restarting anything.
2. `startServiceWorker()` in `src/service-worker.js` first adds a `message`
   listener, so the page is ready to answer when the worker asks for the token.
3. It registers `/sw.js`. On a first visit the browser installs the worker, which
   - calls `skipWaiting()` on `install`, to activate without waiting for tabs using
     an older version to close;
   - calls `clients.claim()` on `activate`, to take control of pages that are
     already open. Normally it would only control pages loaded afterwards.
4. The page waits until the worker is active, then up to a second for it to take
   control. If it doesn't, the page reloads once (see the hard reload note below).
5. `main.js` mounts the Vue app. If startup failed, it logs the error and mounts the
   app anyway, but the image will not load.

### 2. Every image request: adding the token

```mermaid
sequenceDiagram
    participant Page as Page (App.vue, service-worker.js)
    participant SW as Service worker (sw.js)
    participant Vite as Vite dev server (:5173)
    participant Server as Express server (:3000)

    Page->>SW: GET /files/test.png, no token
    SW->>Page: message { type: 'get-token' }
    Page-->>SW: token
    SW->>Vite: GET /files/test.png, token header
    Vite->>Server: same request, proxied
    Server->>Server: compare token
    Server-->>Vite: 200 and the file, or 401
    Vite-->>SW: response
    SW-->>Page: response, shown by <img>
```

1. **Page:** `App.vue` renders `<img src="/files/test.png">` and the browser requests
   the image, with no token.
2. **Worker, `fetch` listener:** the request is intercepted. Anything other than a
   same-origin GET under `/files/` is left to the browser.
3. **Worker, `requestToken()`:** `event.clientId` identifies the page that made the
   request. The worker sends that page a `get-token` message along with one end of a
   `MessageChannel`, a private line for the reply.
4. **Page, `provideToken()`:** the listener calls the function from `main.js` and
   posts the token back through the channel.
5. **Worker, `fetchWithToken()`:** it sends a new request with the `token` header
   added. If there is no page to ask, or no answer within a second, the request goes
   out without the token.
6. **Vite:** it proxies the request to port 3000. To the browser everything comes
   from one origin, so no CORS setup is needed.
7. **Server, `requireToken()`:** it compares the header with its own token. If it
   matches, `express.static` sends the file from `server/files/`; otherwise the
   answer is a 401 with a JSON error.
8. **Back to the page:** the worker hands the response to the browser, which displays
   it in the `<img>` as if it had made the request itself.

## Running it

In one terminal:

```sh
cd server
npm install
npm start
```

In another:

```sh
cd client
npm install
npm start
```

Then open the URL Vite prints, normally <http://localhost:5173>.

To try the server on its own:

```sh
curl -i http://localhost:3000/files/hello.txt                        # 401
curl -i -H "token: abcd1234" http://localhost:3000/files/hello.txt   # 200
```

## What is where

### `server/` – Node.js + Express

| Path | Purpose |
|---|---|
| `index.js` | Checks the `token` header and serves `files/` under `/files` |
| `files/` | The protected files |

The port defaults to 3000 and can be changed with the `PORT` environment variable.
If you change it, update the proxy in `client/vite.config.js` too.

### `client/` – Vue + Vite

| Path | Purpose |
|---|---|
| `public/sw.js` | The service worker: asks the page for the token and adds it to same-origin GET requests under `/files/` |
| `src/service-worker.js` | Registers the worker, waits until it controls the page and answers its token requests |
| `src/main.js` | Holds the token, starts the worker, then mounts the app |
| `src/App.vue` | Displays the image |
| `vite.config.js` | Proxies `/files` to the server, which avoids CORS in development |

## Details worth knowing

- **The app mounts only after the worker controls the page.** Otherwise the first
  image request would go out without the token.
- **The worker asks the page for the token on every request** instead of storing
  it. The browser may stop an idle worker at any time, which clears its variables.
  Opening a `/files/` URL in a blank tab therefore gives a 401: there is no page
  to ask.
- **The worker sends a new request** instead of forwarding the original. `<img>`
  requests use `no-cors` mode, which drops custom headers.
- **A hard reload (Shift+reload) bypasses service workers.** The client detects
  this and reloads the page once to get the worker back.
- **Image paths are bound (`:src="image"`)**, because Vite treats a literal
  `src="/files/..."` in a template as an asset to bundle and the build fails.
- **Service workers need HTTPS**, except on `localhost`.

## Limitations

- The token is a fixed value, set in both `server/index.js` and
  `client/src/main.js`. Anyone who opens the page can read it, so this is not real
  access control. That would need per-user credentials, such as an `HttpOnly`
  session cookie or short-lived tokens.
- The `/files` proxy exists only in the Vite dev server. In production, serve the
  client and `/files` from the same origin.
