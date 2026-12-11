---
name: deploy
description: How Sotto is built and shipped — Dockerfiles, docker-compose (self-host), and the owner's production on the grid server (GitHub Actions → ghcr.io → rollout over Tailscale). Use for anything under deploy/, .github/, a Dockerfile, docker-compose.yml, env templates, CI secrets, or server changes.
---

# Deploy — Sotto

**Estado: no preparado.** Hay `docker-compose.yml` (borrador para self-host) y `deploy/README.md`.

## Dos públicos

1. **Self-hosters** (open source): `docker-compose.yml` en la raíz + `.env.example`. Debe funcionar con
   `cp .env.example .env && docker compose up -d` sin nada del dueño.
2. **El dueño** en `grid`: patrón de la skill **global** `grid-deploy` (CI → ghcr → trigger por Tailscale →
   `rollout.sh`, `nginx-proxy` compartido, red /24 fija). Lo específico de `grid` (dominio, IP, puerto SSH,
   red elegida) **no se escribe en este repo público**: va en GitHub secrets/variables o en el `.env` del servidor.

## Reglas

- Imágenes construidas en CI (`ghcr.io/sismo2003/sotto-{gateway,api,worker,admin}`), nunca en el servidor.
- La sesión de WhatsApp es un volumen; nunca dentro de la imagen. Respáldala: perderla obliga a re-escanear el QR.
- El puerto del gateway nunca se publica. Postgres y Redis en red `internal`, sin puertos publicados.
- Healthchecks en `127.0.0.1`. `mem_limit` en el gateway (Chromium) y `shm_size`.
- En `grid` ya existe un contenedor `whatsapp-bot` (otro número, consumidores `hermes`/`lead_hunter`). Sotto
  corre su **propio** gateway; no lo reutilices ni cambies su compose.
- Migraciones (`prisma migrate deploy`) antes de cambiar las apps; compatibles hacia atrás.

## Antes de dar un cambio por bueno

`docker build` de lo tocado · `docker compose config -q` · `bash -n deploy/*.sh` · `check-secrets.sh --all`.
