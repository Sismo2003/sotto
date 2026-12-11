---
name: whatsapp-gateway
description: How Sotto talks to WhatsApp — apps/gateway with whatsapp-web.js in Docker, the ChannelEvent/SendCommand contract, sessions, pairing, media, HMAC, reconnection and ban-risk rules. Use when touching apps/gateway, packages/contracts/src/channel.ts, pairing/QR, sending or receiving messages, or when adding another channel.
---

# Gateway de WhatsApp

ADR 0002. El gateway es la **única** pieza que importa `whatsapp-web.js`.

## Contrato

- Entrada → `ChannelEvent` v1, salida ← `SendCommand` v1 (`packages/contracts/src/channel.ts`).
  Cambiar el contrato = subir `v` y soportar ambos durante una versión.
- `mentionsBot` y `quotedFromBot` se calculan aquí (el core no conoce IDs de WhatsApp del bot).
- Media: se descarga y se guarda en storage; el evento lleva `MediaRef`, nunca base64.

## Operación

- Un contenedor por número (`ACCOUNT_ID`). `LocalAuth` en `/data/session` (volumen). Chromium del sistema
  (`PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium`, `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true`), `shm_size` ≥ 512m.
- Pairing: QR → evento `account_status` → admin por SSE. Nunca imprimas el QR en logs de producción.
- Reconexión con backoff; al desconectar emite `account_status: disconnected`.
- HMAC (`GATEWAY_HMAC_SECRET`) en ambos sentidos, con timestamp. Puerto solo en la red interna.
- `/send` idempotente por `commandId` (guarda los últimos N en memoria/Redis).

## Salud, vinculación y limitador (ADR 0013)

- Estados de cuenta explícitos (`CONNECTED`, `RECONNECTING`, `LOGGED_OUT`, `RESTRICTED`, `PAUSED`…). Reconecta con backoff
  salvo logout/apagado; **nunca** re-vincules solo (máx. 2 intentos/24 h). Logout → respaldo de la sesión y avisa a una persona.
- Un solo proceso por carpeta de sesión (candado); credenciales atómicas; no abras una segunda conexión mientras otra cierra.
- Versión del cliente fijada y registrada. `SendCommand` responde `SendResult` (solo un id del proveedor cuenta como enviado).
- Limitador de salida (`GATEWAY_*`), nunca escribir primero, solo número dedicado. Referencias: `wiki/referentes/`.

## Para no quemar el número

- Responder solo cuando toca (lo decide el core, pero el gateway limita: N mensajes/min por chat y global).
- Simular escritura (`sendStateTyping`) en respuestas, pausas cortas entre mensajes de un lote.
- Nunca escribir primero a desconocidos ni agregar el bot a grupos masivos.
- El teléfono principal del número debe conectarse al menos cada ~14 días o los dispositivos vinculados caen.

## Otro canal

Varios gateways conviven (ADR 0002): el core enruta por `Account.gatewayUrl` y lee `ChannelCapabilities`.
Antes de operar el gateway de WhatsApp lee `wiki/gateway/` (referencia del wwebJs de producción y solución de errores).

Un gateway nuevo (Baileys, Cloud API, Telegram) emite el mismo contrato. Si necesita un campo nuevo, primero
el contrato, luego el gateway, luego el core.
