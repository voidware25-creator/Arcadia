# Arcadia

Arcadia is a custom web proxy platform built with Scramjet, BareMux, a Service Worker proxy architecture, and Bare transport backend.

## Render Deployment

These files were added to support production deployment on Render:

- `server.js` — production-ready Node/Express entrypoint with graceful shutdown, health checks, request logging, and websocket upgrade handling.
- `render.yaml` — Render service configuration.
- `.gitignore` and `.dockerignore` — exclude local files, node_modules, and logs.
- `Dockerfile` — optional container deployment manifest.

### Exact Render settings

- Service type: `Web Service`
- Environment: `Node`
- Plan: `Free`
- Branch: `main` (or your default branch)
- Build command: `pnpm install`
- Start command: `pnpm start`
- Health check path: `/health`
- Environment variables:
  - `NODE_ENV=production`
  - `PORT` is provided automatically by Render

### Exact commands

Local install:

```bash
pnpm install
```

Build command for Render:

```bash
pnpm install
```

Start command for Render:

```bash
pnpm start
```

Local run:

```bash
PORT=8000 pnpm start
```

On Windows PowerShell:

```powershell
$env:PORT=8000; pnpm start
```

### How Arcadia frontend/backend connect

Arcadia serves the frontend and proxy backend from the same service:

- `public/Arcadia.html` is served at `/`
- `public/sw.js` is registered via `navigator.serviceWorker.register("./sw.js")`
- Scramjet assets are served from `/scram/`
- BareMux assets are served from `/baremux/`
- Epoxy transport assets are served from `/epoxy/`
- Wisp websocket upgrades are handled on `/wisp/`

Because the app is served from the same origin on Render, the service worker registration and BareMux transport routing work without cross-origin issues.

### Optional Docker deployment

This repository includes a `Dockerfile` for containerized deployment if you want to use Render's Docker service instead of the Node environment.

Build locally:

```bash
docker build -t arcadia .
```

Run locally:

```bash
docker run -p 8000:8000 arcadia
```

### Custom domain setup on Render

1. In the Render dashboard, open your Arcadia service.
2. Go to the `Settings` tab and add a custom domain.
3. Follow Render's DNS instructions to add a CNAME or A record for your domain.
4. Wait for DNS propagation and Render certificate issuance.

### Render free-tier limitations

- Free services can sleep after a period of inactivity.
- Available CPU and RAM are limited compared to paid plans.
- Concurrent websocket or transport connections may be throttled.
- External proxy fetches can still be blocked by target websites or network policies.
- Free tier does not guarantee uptime or performance under heavy load.

### Known production risks

- Service worker proxy behavior requires HTTPS; Render automatically provides TLS for deployed URLs.
- Websocket upgrades on Render free tier may disconnect if idle or if too many concurrent connections exist.
- If target destinations block proxy traffic, the backend may fail on those requests.
- If you change the deployment branch or service URL, update any stored Wisp or transport endpoints in the app.

### Validation

The following paths are served in production:

- `/health`
- `/scram/scramjet.all.js`
- `/scram/scramjet.sync.js`
- `/scram/scramjet.wasm.wasm`
- `/baremux/`
- `/epoxy/`
- `/wisp/` websocket upgrades

## Notes

- No existing proxy behavior was removed.
- The server retains the current Express static routing and proxy upgrade routing.
- Deployment improvements are limited to lifecycle, logging, and configuration.
