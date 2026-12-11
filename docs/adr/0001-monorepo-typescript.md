# 0001 — TypeScript monorepo with npm workspaces

- Status: accepted
- Date: 2026-12-11

## Context
Five deployables (gateway, api, worker, admin) share event contracts, the DB client and the plugin SDK.
The project is open source: contributors need types to write plugins safely, and tool schemas for the
model must match the code that runs them.

## Decision
One repository, npm workspaces (`apps/*`, `packages/*`, `plugins/*`), TypeScript everywhere, Node 24 LTS,
ES modules. Zod schemas are the single source for runtime validation, TS types and the JSON Schema sent to
the model as tool definitions. Backend stays on Express 5 (the maintainer's usual stack); admin on
React 19 + Vite.

## Consequences
- One `npm install`, one CI, atomic changes across contract + producer + consumer.
- A build step (`tsc`/`tsx`) the maintainer's other projects (plain JS) do not have.
- Each app still builds its own Docker image with the repo root as context.

## Alternatives considered
- Plain JavaScript (maintainer's other repos) — no types for plugin authors; tool schemas drift.
- pnpm/turborepo — faster, but one more tool to learn for contributors; can be adopted later.
- Python for the worker — splits the codebase; the media/AI libraries we need exist in Node.
