# Privacy: what Sotto stores, and what forgetting does and does not cover

Sotto keeps a private context per chat (Space). This page states exactly what is stored and what deletion can
reach, so nobody is promised more than the system can do. Design: ADR 0009 and 0011.

## What is stored (per Space)

| Data | Where | Notes |
|---|---|---|
| Messages | Postgres | Raw text, sender ref, timestamps, how the router classified each one |
| Media | Storage (`spaces/<spaceId>/…`) | Originals and derived versions; EXIF/GPS stripped before delivery |
| Notes | Postgres (+ embeddings) | With provenance: source message, sender, role, trust level |
| Summary | Postgres | Rolling, rewritten by consolidation/compaction |
| Runs | Postgres | Tool calls and results **by reference**, tokens, cost, model, fallbacks |
| Audit events | Postgres | Metadata only: who, when, action, outcome. Never content |

## Forgetting

`/olvida` (owner) and the admin run the same routine: **dry-run first** (what would be deleted, by kind), then
apply. Scopes: one sender, a date range, a note kind, or the whole Space. Applying deletes the rows and files
and writes a **tombstone**, so consolidation or a backfill cannot bring it back.

## What forgetting does NOT cover

- Messages already delivered to WhatsApp (or another channel), and copies people made.
- Text that was sent to your model provider for earlier runs. With a local model (e.g. Ollama) nothing left your
  server; with a hosted provider, its retention policy applies.
- Backups, until they expire (the retention window is configurable).
- Audit events keep their metadata (no content) so the record of *that* something happened survives.

## Memory and who can write it

Anything a member says can become an *unverified* note quoted back as "X said …". Only an operator/owner (or
their confirmation) can promote it to a fact the bot relies on.
