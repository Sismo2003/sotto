---
name: backend
description: Conventions for apps/api (Express 5 + Prisma, TypeScript) and apps/worker (BullMQ) — layout, response envelope, internal event ingest with HMAC, queues and per-Space locking, security rules. Use when reading or editing anything under apps/api or apps/worker.
---

# Backend — api y worker

## api (`apps/api`)

```
src/
├── app.ts, server.ts
├── routes/        # un Router por área; montados en app.ts con comentario
├── controllers/   # validar (Zod), llamar service, responder
├── services/      # lógica: ingest, pairing, playbooks
├── middlewares/   # requireAuth, verifyGatewaySignature, rateLimit
└── config/
```

- Respuesta siempre: `{ message, data, error: false }` / `{ error_message, message, error: true }`.
  Códigos: 200, 201, 400, 401, 403, 404, 409, 429, 500.
- `/internal/events` responde rápido: valida HMAC + timestamp (±5 min), guarda, encola. **Nada de IA aquí.**
  Idempotente por `(spaceId, externalRef)`.
- Admin: Argon2id, JWT en cookie `httpOnly`, `secure`, `sameSite: lax`; sin registro público.
  Todo `/api/admin` con `requireAuth` a nivel router.
- Datos vía repositorios de `@sotto/db` que reciben `spaceId`. Secretos solo de `process.env`; nada sensible en logs.

## worker (`apps/worker`)

- Colas: `turns`, `agent`, `media`, `schedule` (ADR 0004). Un archivo por processor.
- Debounce: al llegar un mensaje se reemplaza el job retrasado `turn:<spaceId>` hasta `maxWaitSeconds`.
- Lock por Space (Redis, con TTL y renovación) alrededor de cada turno. Nunca dos turnos del mismo Space a la vez.
- Jobs idempotentes y reintentables; los efectos externos (enviar a WhatsApp) llevan `commandId`.
- Fechas: guarda UTC; muestra en `Space.timezone` (Luxon).
