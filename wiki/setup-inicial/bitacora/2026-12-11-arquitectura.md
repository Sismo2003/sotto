---
tipo: bitacora
tema: setup-inicial
fecha: 2026-12-11
---

# Arquitectura inicial

Tema: [[setup-inicial]]

## Qué se hizo

- Diseño en `docs/architecture.md` y ADR 0001–0008 en `docs/adr/`.
- Monorepo: `apps/{gateway,api,worker,admin}`, `packages/{contracts,db,agent,plugin-sdk}`,
  `plugins/{core,social-studio,trip-planner}`, `playbooks/`.
- Borradores: contratos Zod (`packages/contracts/src/`), API de plugins (`packages/plugin-sdk/src/index.ts`),
  schema Prisma (`packages/db/prisma/schema.prisma`), `docker-compose.yml`.
- Reglas para agentes (`CLAUDE.md`, `.claude/skills/`) y archivos open source (README, CONTRIBUTING, SECURITY,
  LICENSE, CODE_OF_CONDUCT, `.github/`).

## Decisiones y de quién fueron

| Decisión | De quién |
|---|---|
| WhatsApp con `whatsapp-web.js` en Docker, número propio comprado en Twilio | Dueño |
| Proyecto open source, escalable a muchos grupos, admin web | Dueño |
| Contexto propio por grupo | Dueño |
| Callado por defecto: actúa con mención, comando o tarea detectada | Dueño (pedido), forma concreta del agente |
| Gateway separado del core, contrato de canal | Agente (ADR 0002) |
| TypeScript, Postgres + pgvector, Redis + BullMQ, Apache-2.0 | Agente, **pendiente de aceptar** |
| Loop propio sobre Messages API en lugar de Managed Agents | Agente (ADR 0005) |

## De dónde salen las convenciones

- Proceso, git, bitácora, deploy, backend y migraciones: QC-Drywall y photosByArelli.
- Open source (inglés en docs públicos, plantillas de issues/PR, Apache-2.0): CarMaps.
- `check-secrets.sh` de QC-Drywall con dos añadidos: carpetas de sesión de WhatsApp y IDs reales de WhatsApp.

## Verificado

| Qué | Cómo |
|---|---|
| Scripts sin errores de sintaxis | `bash -n` sobre `scripts/*.sh` y `.claude/skills/*/*.sh` |
| Sin secretos en el árbol | `check-secrets.sh --all` |
| Wiki válida | `validar-docs.sh` |
| Compose bien formado | `docker compose config -q` con `.env.example` y `POSTGRES_PASSWORD=ci` |
| Schema Prisma válido | `npx prisma@6 validate` (requiere `previewFeatures = ["postgresqlExtensions"]` por pgvector) |
| Regla nueva de IDs de WhatsApp | detecta números e IDs de grupo reales; deja pasar los ficticios con `5555` |

## No verificado

- Los `.ts` no se han compilado (no hay `node_modules` ni `tsconfig` por paquete).
- El schema no se ha migrado contra un Postgres real (pgvector incluido).
- El CI no ha corrido en GitHub.

## Trampas

- En `grid` ya corre un contenedor `whatsapp-bot` con otro número y consumidores propios (`hermes`,
  `lead_hunter`). Sotto no lo reutiliza.
- El skill global `apple-liquid-glass` es un symlink; se copió con `cp -RL` (con `cp -R` queda roto).
- Con `internal: true` una red de Docker no tiene salida a internet: gateway, api y worker necesitan la red `egress`.
