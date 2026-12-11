# Handoff

**Actualizado:** 2026-12-11

## Dónde estamos

Fase 0 (arquitectura). **No hay aplicaciones ejecutables.**

| Pieza | Estado |
|---|---|
| `docs/architecture.md`, `docs/adr/0001–0013`, `docs/privacy.md` | 0001–0005 `accepted`; 0006–0013 `proposed` |
| `wiki/referentes/` | Revisión de NanoClaw y OpenClaw |
| `wiki/gateway/` | Referencia del wwebJs real, checklist y solución de errores (documento vivo) |
| `packages/contracts` | Borrador de `ChannelEvent`, `SendCommand` y schema de playbook (Zod), sin compilar |
| `packages/plugin-sdk` | Borrador de la API de plugins, sin compilar |
| `packages/db/prisma/schema.prisma` | Borrador, sin migraciones |
| `playbooks/` | Ejemplos `social-studio` y `trip-planner` |
| `apps/*`, `plugins/*`, `packages/agent` | Solo README con el diseño |
| `docker-compose.yml` | Borrador; las imágenes no existen |
| `.github/`, skills, wiki, hooks | Listos; CI sin probar en GitHub |
| git | `main` con 2 commits; los cambios de hoy están sin commitear |

## Decisiones

**Cerradas (2026-12-11):** ADR 0001–0005 aceptados (0002 = gateways enchufables y simultáneos; 0005 = sin proveedor
de LLM fijo: `openai-compatible` para Ollama/MiniMax/etc. y `anthropic`). Nombre: se queda Sotto. El número del bot
llegará después y se lee de `BOT_PHONE_NUMBER`.

**Abiertas (del dueño):** ADR 0012 (modelo de confianza) y 0013 (salud del gateway y limitador), y decidir si el primer gateway
es whatsapp-web.js o Baileys (ver `wiki/referentes/nanoclaw-vs-openclaw.md`). Además: ADR 0006 (aislamiento), 0007 (plugins/playbooks), 0008 (licencia) y los nuevos 0009 (memoria con
procedencia y olvido), 0010 (turnos y cola), 0011 (roles de modelo, failover, auditoría): falta su OK. Ya están en el contrato
y el esquema como borrador (ver `wiki/setup-inicial/bitacora/2026-12-11-ideas-openclaw.md`).
Número del bot: confirmar que acepta el código de verificación. Nombre del repo/paquete npm (`sotto` puede estar tomado).

## Siguiente paso

1. Revisar arquitectura y ADR con el dueño.
2. Hito 1 — "eco con memoria": gateway (desde el wwebjs actual del dueño) → api → Postgres → worker con router
   por mención → respuesta simple. Admin mínimo: login, pairing por QR, lista de Spaces, asignar playbook.
3. Hito 2 — `packages/agent` + plugin `core` (memoria, resumen, reply/deliver).
4. Hito 3 — `trip-planner` (útil pronto, menos riesgo). Hito 4 — `social-studio` (sharp, ffmpeg).

## Pendientes del dueño

- Crear el repositorio en GitHub y autorizar el primer commit/push.
- Entregar el número del bot (con su cuenta de WhatsApp) para vincularlo. El `wwebJs` del servidor del dueño ya se leyó; ver `wiki/gateway/`.
