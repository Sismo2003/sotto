# Security

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's private vulnerability reporting
("Security" tab → "Report a vulnerability"). We aim to respond within 7 days.

## What we consider sensitive

- WhatsApp session folders (they are full account credentials).
- `.env` files, API keys, `DATA_ENC_KEY`, `GATEWAY_HMAC_SECRET`, `SESSION_SECRET`.
- Chat contents, media, phone numbers and names of people in the chats.

## For contributors and operators

- Secrets only in `.env` (never committed) or your platform's secret store. The repo ships `.env.example` only.
- `npm run check:secrets` runs as a pre-commit hook and in CI on every tracked file.
- The gateway's HTTP port must never be published; it talks to the api on an internal network with HMAC.
- If a secret is ever published, **rotate it**. Removing it from history is not enough.
