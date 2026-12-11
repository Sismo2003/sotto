# Deploy

> Not ready. The app images don't exist yet.

- **Single server / self-host:** the root [`docker-compose.yml`](../docker-compose.yml) with a `.env` copied from
  [`.env.example`](../.env.example). Put any reverse proxy with TLS in front of the `admin` container (port 8080
  on loopback), which serves `/admin` and proxies `/api`.
- **CI/CD:** images are built in GitHub Actions and pushed to `ghcr.io`; the server only pulls. Rollout script,
  vhost template and server setup will live here (`rollout.sh`, `nginx/*.template`, `.env.template`).

Back up two volumes: `pgdata` (everything) and `wa-session` (losing it means re-pairing the number).
