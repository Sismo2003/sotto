# Handoff

**Actualizado:** 2026-12-16

## Dónde estamos

Fases 0 y 1 del plan terminadas: el recorrido completo de un mensaje funciona con un **WhatsApp simulado** y una
respuesta fija. Aún no hay WhatsApp real, admin ni LLM. Detalle en `wiki/plan/bitacora/2026-12-16-fases-0-y-1.md`.

| Pieza | Estado |
|---|---|
| `packages/contracts`, `packages/db` | Funcionando, con migración inicial y tests |
| `apps/api` | `/internal/events`, salud y CLI `npm run spaces` (aprobar y pausar chats) |
| `apps/worker` | Cola `turns` con espera, candado por Space, outbox y respuesta fija |
| `apps/gateway-sim` | Simulador de terminal (`npm run sim`); lo usan los tests |
| `packages/agent` | Solo el router por reglas |
| `packages/plugin-sdk` | Borrador; compila |
| `apps/gateway`, `apps/admin`, `plugins/*` | Solo README con el diseño |
| `docker-compose.yml` | Borrador; las imágenes no existen. Para desarrollo: `docker-compose.dev.yml` |
| CI | Con tipos, lint y tests; sin probar en GitHub |
| git | `main` en GitHub; `docs/design-decisions-and-references` y `feat/foundations-and-simulated-echo` sin push |

Arrancar: `npm ci`, `npm run setup:dev`, `npm run dev` y, en otra terminal, `npm run sim`. Requiere Node 24.

## Decisiones

**Aceptados:** ADR 0001–0006 y 0010. Nombre: se queda Sotto. El número del bot se lee de `BOT_PHONE_NUMBER`.

**Abiertas (del dueño):** primer gateway (whatsapp-web.js o Baileys) y ADR 0012 y 0013, antes de la fase 2; ADR 0007, 0009
y 0011, antes de la fase 4; ADR 0008 (licencia). La tabla con recomendaciones está en `wiki/plan/README.md`.

## Siguiente paso

Fase 2 — WhatsApp real (`wiki/plan/README.md`). Antes de usar chats reales hay que atender los mensajes borrados.

## Pendientes del dueño

- Autorizar el push de las dos ramas.
- Confirmar que el número recibe el código de verificación de WhatsApp.
- Entregar el número del bot (con su cuenta de WhatsApp) para vincularlo. El `wwebJs` del servidor del dueño ya se leyó; ver `wiki/gateway/`.
