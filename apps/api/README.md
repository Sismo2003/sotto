# api

Express 5 + Prisma (TypeScript). Stateless. **Built so far: `/internal/events`, `/api/health` and the `npm run spaces` CLI.**

- `POST /internal/events` — from gateways (HMAC). Validates, upserts Space/Participant, stores the Message,
  extends the Space's debounced turn job. Responds fast; no AI here.
- `/api/admin/*` — admin REST (cookie session, `requireAuth` at router level).
- `/api/admin/accounts/:id/pairing` — SSE with QR/status.
- `/api/public/share/:token` — read-only pages (e.g. shared itinerary), rate-limited.
- `GET /api/health`.

Response envelope (same as the maintainer's other projects):
`{ message, data, error: false }` · `{ error_message, message, error: true }`.

Planned layout: `src/{routes,controllers,services,middlewares,validators,config}`. Data access via
`@sotto/db` repositories that take a `spaceId`.
