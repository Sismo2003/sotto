# Handoff

**Actualizado:** 2026-12-11

## Dónde estamos

Fase 0 (arquitectura). **No hay aplicaciones ejecutables.**

| Pieza | Estado |
|---|---|
| `docs/architecture.md`, `docs/adr/0001–0008` | Escritos, estado `proposed`: falta que el dueño los acepte |
| `packages/contracts` | Borrador de `ChannelEvent`, `SendCommand` y schema de playbook (Zod), sin compilar |
| `packages/plugin-sdk` | Borrador de la API de plugins, sin compilar |
| `packages/db/prisma/schema.prisma` | Borrador, sin migraciones |
| `playbooks/` | Ejemplos `social-studio` y `trip-planner` |
| `apps/*`, `plugins/*`, `packages/agent` | Solo README con el diseño |
| `docker-compose.yml` | Borrador; las imágenes no existen |
| `.github/`, skills, wiki, hooks | Listos; CI sin probar en GitHub |
| git | `git init` en `main`, **sin commits** |

## Decisiones abiertas (del dueño)

1. Aceptar o cambiar los ADR (en especial TypeScript 0001, Postgres 0003 y licencia 0008).
2. Modelo por rol (`router`, `observer`, `agent`): hoy todos `claude-opus-5-5` por defecto; usar uno más barato
   para router/observers es decisión de costo del dueño.
3. Número para el bot: confirmar que el número de Twilio acepta el código de verificación de WhatsApp.
4. Nombre del repo en GitHub y del paquete npm (`sotto` puede estar tomado).

## Siguiente paso

1. Revisar arquitectura y ADR con el dueño.
2. Hito 1 — "eco con memoria": gateway (desde el wwebjs actual del dueño) → api → Postgres → worker con router
   por mención → respuesta simple. Admin mínimo: login, pairing por QR, lista de Spaces, asignar playbook.
3. Hito 2 — `packages/agent` + plugin `core` (memoria, resumen, reply/deliver).
4. Hito 3 — `trip-planner` (útil pronto, menos riesgo). Hito 4 — `social-studio` (sharp, ffmpeg).

## Pendientes del dueño

- Crear el repositorio en GitHub y autorizar el primer commit/push.
- Compartir el `src/` del contenedor `wwebJs` actual de `grid` para reutilizar el normalizador y el Dockerfile.
