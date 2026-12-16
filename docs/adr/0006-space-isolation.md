# 0006 — The Space (chat) is the unit of isolation

- Status: accepted
- Date: 2026-12-11

## Context
A client's brand assets must never leak into a family trip, and vice versa. The bot will live in many chats.

## Decision
Every persisted entity has a non-null `spaceId` (except Accounts, users of the admin and global config).
The worker hands plugins a `SpaceContext` whose repositories are already scoped; plugins never get a raw DB
client. Storage keys start with `spaces/<spaceId>/`. Prompt context is assembled only from the current Space,
plus explicitly linked Spaces (e.g. an output Space) for delivery, never for reading memory.

## Consequences
- Isolation is enforced by construction, testable with a "cross-Space leak" test suite.
- Cross-Space features (a global brand kit shared by several client chats) need an explicit, opt-in link.

## Alternatives considered
- Shared memory with tags — one bug away from a leak.
