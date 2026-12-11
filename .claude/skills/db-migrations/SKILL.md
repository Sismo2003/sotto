---
name: db-migrations
description: How to change the database schema in Sotto (Prisma + Postgres + pgvector) — workflow, naming, Space isolation rules, what to commit. Use whenever a change adds or edits a model, table, column, index or vector field.
---

# Migraciones (Prisma + Postgres)

Schema: `packages/db/prisma/schema.prisma` (hoy es **borrador**, sin migraciones).

1. Edita `schema.prisma`.
2. `npm -w @sotto/db exec prisma migrate dev --name add_trip_items` (snake_case, describe el cambio).
3. Commitea la carpeta de la migración. Una migración aplicada no se edita: se genera otra.
4. Producción: `prisma migrate deploy` (lo hace el rollout). Nunca `migrate dev` contra producción.

## Reglas

- Todo modelo que pertenece a un chat lleva `spaceId` no nulo, `onDelete: Cascade` desde `Space` e índice que
  empiece por `spaceId` (ADR 0006). Si no, explica por qué en el PR.
- Estado de plugins: modelos con prefijo del plugin (`TripDay`, `ContentItem`), también con `spaceId`.
- Columnas vector: `Unsupported("vector")`, consultas en el repositorio con `$queryRaw` + test.
- Compatibles hacia atrás: el rollback de imagen no revierte el schema.
- No asumas que una migración ya corrió en un entorno hasta confirmarlo.
