---
tema: referentes
fecha: 2026-12-11
---

# Revisión de NanoClaw y OpenClaw

## Qué se hizo

- Leídos de NanoClaw (`nanocoai/nanoclaw`): README, sus documentos de aislamiento, seguridad y memoria,
  la skill `add-whatsapp`, `setup/whatsapp-auth-version.ts` y `src/channels/whatsapp.ts` (rama `channels`, ~1160 líneas).
- Leídos de OpenClaw 2026.12.8: `channels/whatsapp.md`, `gateway/security/trust-model.md`, `rate-limiting.md`, sandboxing.
- Resultado: [[nanoclaw-vs-openclaw]]. ADR nuevos 0012 (modelo de confianza y aislamiento de ejecución) y 0013 (salud del
  gateway, vinculación segura y limitador de salida).
- Contrato: `SendResult`, estados de cuenta nuevos (`reconnecting`, `logged_out`, `restricted`, `paused`), `statusReason`,
  `sender.isBot/phone`. Playbook: bloque `access`. Prisma: estados y campos de salud en `Account`. `.env.example`: variables del limitador.

## Decisiones

| Decisión | Por quién | Por qué |
|---|---|---|
| Sin herramienta de ejecución de código en v1; media en trabajador sandboxeado | agente (propuesto) | Solo así el aislamiento por datos basta |
| Limitador de salida y estados de cuenta propios | agente (propuesto) | Ninguno de los dos referentes los trae |
| Solo número dedicado | agente (propuesto) | Sotto vive en grupos; el compartido pone en riesgo la cuenta personal |
| Considerar Baileys como gateway | pendiente del dueño | Ambos referentes lo usan; evita Chromium |

## Verificado vs. no verificado

| Pieza | Prueba |
|---|---|
| Contrato y playbook | `tsc --strict` con Zod 4 y parse de los dos playbooks de ejemplo |
| `schema.prisma` | `prisma validate` → válido |
| Lo dicho de NanoClaw/OpenClaw | Leído en su código y documentación; nada ejecutado |

**Lo que NO está verificado:** que ninguno tenga detección de bans o limitador de envíos (búsqueda de texto, no auditoría);
los códigos de cierre de Baileys citados en ADR 0013 vienen de memoria y hay que contrastarlos con la versión que se fije;
las cifras de estrellas son de la API de GitHub de hoy; el tamaño "casi medio millón de líneas" de OpenClaw es una
afirmación del README de NanoClaw, no medida por nosotros; el calentamiento de números es práctica de la comunidad.

## Trampas descubiertas

- `qwibitai/nanoclaw` y `nanocoai/nanoclaw` son el mismo repositorio (redirección).
- Los adaptadores de canal de NanoClaw no están en `main` sino en la rama `channels`.
- La OpenClaw instalada (2026.5.28) es seis meses más vieja que `latest`.

## Siguiente paso

El dueño decide: ADR 0006–0013 y si el primer gateway será whatsapp-web.js o Baileys.

---
Relacionado: [[referentes]] · [[gateway]]
