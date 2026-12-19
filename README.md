# bkgen

Skeleton: a home page titled "bkgen" behind sign-in through [Garmr](https://github.com/raphaelmdcoelho/garmr) (OIDC). React + Vite frontend (`web/`), Node backend (`server/`), SQLite behind a `Store` interface.

## Develop

Needs Node 24+.

```sh
cp .env.example .env     # fill in; for local use BASE_URL=http://localhost:5173
npm --prefix server ci && npm --prefix web ci
npm run dev:server       # :3000  (export the env vars first)
npm run dev:web          # :5173, proxies /api
npm run typecheck && npm test
```

Server env: `BASE_URL`, `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `SESSION_SECRET`; optional `PORT`, `DATABASE_PATH`.

## Change the database

The app only talks to `Store` (`server/src/store.ts`). Write another implementation and swap the one line in `server/src/main.ts`.

## Deploy (GitHub Actions -> VPS)

Same pattern as Garmr: push to `main` -> tests -> files copied to `/opt/bkgen` over SSH -> `docker compose up -d --build` -> `/health` check.

One-time setup:

1. **DNS**: A record `bkgen.rabb.com.br` -> `143.95.187.39`.
2. **Garmr** (admin > Client Apps): register `bkgen` with redirect URL `https://bkgen.rabb.com.br/api/auth/callback`; copy the client id and secret (shown once). Grant yourself Access.
3. **VPS**:
   ```sh
   mkdir -p /opt/bkgen && cd /opt/bkgen
   cp <.env.example contents> .env   # fill OIDC_CLIENT_ID/SECRET, SESSION_SECRET=$(openssl rand -base64 32)
   ```
4. **Caddy** (rabb-reverse-proxy repo): add `sites/bkgen.caddy`
   ```
   {$BKGEN_DOMAIN} {
   	reverse_proxy bkgen:3000
   }
   ```
   add `BKGEN_DOMAIN` to its `.env.example` and to `/opt/rabb-reverse-proxy/.env`, then `docker compose up -d --force-recreate caddy` there (see that README).
5. **GitHub secrets** on this repo: `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`, `VPS_USER`, `VPS_HOST`, `VPS_PORT` (=22022).
