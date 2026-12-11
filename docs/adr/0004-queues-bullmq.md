# 0004 — Redis + BullMQ for turns, jobs and schedules

- Status: proposed
- Date: 2026-12-11

## Context
Messages arrive in bursts; agent runs and video renders take seconds to minutes; reminders and daily
briefs must fire at a time; and a chat's turns must be processed in order.

## Decision
BullMQ on Redis. Queues: `turns` (debounced per Space via a delayed job keyed by `spaceId`, extended on
each new message up to a max wait), `agent`, `media`, `schedule` (repeatable/delayed jobs). A per-Space
lock guarantees one turn at a time per chat.

## Consequences
- Workers are stateless and scale horizontally; per-Space order is preserved.
- Failed jobs are visible and retryable from the admin.
- Redis becomes a required service (small).

## Alternatives considered
- Postgres-only queue (pg-boss) — one service less; weaker delayed/debounce ergonomics and admin tooling.
- In-process timers — lost on restart; no horizontal scaling.
