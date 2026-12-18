# Protected image retrieval

A learning project that shows how to display an image in a plain `<img>` tag when
the server only hands it out to requests carrying a custom `token` header.

Browsers offer no way to add headers to `<img>` requests, so a service worker
intercepts them and adds the token.

## How it works

```
<img src="/files/test.png">
        │  no token
        ▼
service worker (client/public/sw.js)
        │  asks the page for the token and adds it as a "token" header
        ▼
Vite dev server, proxies /files (client/vite.config.js)
        │
        ▼
Express server on port 3000 (server/index.js)
        │  checks the token: 401 if missing or wrong
        ▼
server/files/test.png
```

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
