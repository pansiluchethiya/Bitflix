# Deployment

Artefacts only. Host configuration is the operator's responsibility.

## Processes

There are no containers. Build once, then run the two Node processes under a
process supervisor (systemd, launchd, pm2, or equivalent):

```bash
cp .env.example .env      # then edit
pnpm install --frozen-lockfile
pnpm build                # web → apps/web/build

# API
pnpm -F @bitflix/api start          # Hono on :8787

# Web
node apps/web/build/index.js        # adapter-node on :3000
```

Two services:

- `bitflix-api` — Hono on `:8787`, SQLite at `data/bitflix.db`. Runs TypeScript
  directly via Node's type stripping.
- `bitflix-web` — SvelteKit `adapter-node` on `:3000`.

`BITFLIX_API_URL` must be reachable **from the browser**, not just from the web
process. Publish the API behind nginx too (see below).

## nginx reverse proxy

```nginx
server {
  listen 443 ssl http2;
  server_name bitflix.example.com;

  ssl_certificate     /etc/letsencrypt/live/bitflix.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/bitflix.example.com/privkey.pem;

  gzip on;
  gzip_types text/css application/javascript application/json image/svg+xml;
  gzip_min_length 512;

  # Immutable build assets
  location /_app/immutable/ {
    proxy_pass http://127.0.0.1:3000;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  # API
  location /api/ {
    proxy_pass http://127.0.0.1:8787;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location /iptv/ {
    proxy_pass http://127.0.0.1:8787;
  }

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}

server {
  listen 80;
  server_name bitflix.example.com;
  return 301 https://$host$request_uri;
}
```

With that routing, set `BITFLIX_API_URL=https://bitflix.example.com` so browser
calls are same-origin.

## TLS

```bash
certbot --nginx -d bitflix.example.com
```

Renewal is handled by the distro timer. Verify with `certbot renew --dry-run`.

## Database

- SQLite, WAL mode, single writer.
- Back up by copying `data/bitflix.db` while the API is idle, or use
  `sqlite3 data/bitflix.db ".backup '/backup/bitflix-$(date +%F).db'"`.
- The schema is created idempotently on boot (`CREATE TABLE IF NOT EXISTS`).
- Seed with `pnpm seed`.

## EPG sync

Configured XMLTV sources are listed in `apps/api/src/services/epg.ts`. Trigger a
manual sync:

```bash
curl -X POST https://bitflix.example.com/iptv/refresh \
  -H "Authorization: Bearer $BITFLIX_ADMIN_TOKEN"
```

Schedule it with a system cron or an entry in the host's timer:

```cron
0 */6 * * * curl -s -X POST http://127.0.0.1:8787/iptv/refresh -H "Authorization: Bearer $TOKEN" > /dev/null
```

## Health

- `GET /health` — API liveness plus seed state.
- Supervise both processes; restart the web process after a failed build, and
  gate traffic on `/health` before routing to the API.
