# 0003 — Postgres + pgvector + Prisma

- Status: accepted
- Date: 2026-12-11

## Context
We need relational data (spaces, participants, runs), flexible JSON (playbook overrides, plugin config,
notes), and semantic search over notes and asset descriptions — all scoped by Space.

## Decision
Postgres 17 with the `pgvector` extension. Prisma for schema and migrations, always (all schema changes go through Prisma migrations);
vector columns and similarity queries through `$queryRaw` in a small repository layer.

## Consequences
- One database for relational, JSON and vectors; no separate vector store to run.
- The maintainer's other projects use MySQL/MariaDB; this one does not.
- Prisma's vector support is via `Unsupported("vector")`, so those queries are raw SQL and need tests.

## Alternatives considered
- MySQL/MariaDB — familiar, but no mature vector type; JSON querying is weaker.
- SQLite — great for a single-box install, poor for many concurrent workers.
- A separate vector DB — one more service to operate for no gain at this size.
