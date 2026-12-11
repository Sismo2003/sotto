# gateway

Speaks WhatsApp through `whatsapp-web.js`. **The only code that imports it** (ADR 0002).

- One container = one Account (`ACCOUNT_ID`). Session in a mounted volume (`/data/session`), never in the image.
- In: WhatsApp events → `ChannelEvent` (`@sotto/contracts`) → `POST $CORE_URL/internal/events`, HMAC-signed.
- Media: downloaded, written to storage, sent as a `MediaRef`. The api never receives base64.
- Out: `POST /send` with a `SendCommand` (HMAC-signed, idempotent by `commandId`), on the internal network only.
- Pairing: QR and status are sent as `account_status` events; the admin shows them.
- Knows nothing about Spaces, playbooks or AI.

Reads `BOT_PHONE_NUMBER` (digits only) from the environment to request a pairing code and to recognise its own id.
Operational notes and known failures: `wiki/gateway/` (Spanish).

Based on the maintainer's existing wwebjs container (Chromium from the distro, `PUPPETEER_EXECUTABLE_PATH`).

Planned layout:
```
src/
  index.ts        boot, health (/healthz)
  client.ts       wwebjs client, LocalAuth, reconnect/backoff
  normalize.ts    wwebjs Message → ChannelEvent
  media.ts        download → storage
  send.ts         SendCommand → wwebjs
  sign.ts         HMAC sign/verify
```
