---
name: db-migrations
description: How to change the database schema in Sotto (Prisma + Postgres + pgvector) — workflow, naming, Space isolation rules, what to commit. Use whenever a change adds or edits a model, table, column, index or vector field.
---

# Migraciones (Prisma + Postgres)

Schema: `packages/db/prisma/schema.prisma` (config en `packages/db/prisma.config.ts`; `DATABASE_URL` sale de `.env.dev`).

1. Edita `schema.prisma`.
2. `set -a; . ./.env.dev; set +a; cd packages/db && npx prisma migrate dev --name add_trip_items` (snake_case, describe el cambio).
3. Commitea la carpeta de la migración. Una migración aplicada no se edita: se genera otra.
4. Producción: `prisma migrate deploy` (lo hace el rollout). Nunca `migrate dev` contra producción.

## Reglas

- Todo modelo que pertenece a un chat lleva `spaceId` no nulo, `onDelete: Cascade` desde `Space` e índice que
  empiece por `spaceId` (ADR 0006). Si no, explica por qué en el PR.
- Estado de plugins: modelos con prefijo del plugin (`TripDay`, `ContentItem`), también con `spaceId`.
- Columnas vector: `Unsupported("vector")`, consultas en el repositorio con `$queryRaw` + test.
- `Note.search` es `tsvector` (`Unsupported`): Prisma genera el índice GIN, pero no columnas generadas; esa línea va a mano en
  el SQL de la migración. La recuperación híbrida (texto + vector) vive en el repositorio, con test.
- `AuditEvent` es solo metadatos: no añadas columnas con contenido de mensajes, prompts ni argumentos (ADR 0011).
- Compatibles hacia atrás: el rollback de imagen no revierte el schema.
- No asumas que una migración ya corrió en un entorno hasta confirmarlo.
