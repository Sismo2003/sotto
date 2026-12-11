# Architecture Decision Records

One file per decision. Status: `proposed` → `accepted` → (`superseded by NNNN`). A decision is changed by
writing a new ADR, not by editing an accepted one.

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-monorepo-typescript.md) | TypeScript monorepo with npm workspaces | accepted |
| [0002](0002-channel-gateway.md) | Channels through pluggable gateways behind a channel contract (WhatsApp first) | accepted |
| [0003](0003-postgres-prisma.md) | Postgres + pgvector + Prisma | accepted |
| [0004](0004-queues-bullmq.md) | Redis + BullMQ for turns, jobs and schedules | accepted |
| [0005](0005-agent-runtime.md) | Self-hosted agent loop, provider-agnostic (cloud or local models) | accepted |
| [0006](0006-space-isolation.md) | The Space (chat) is the unit of isolation | proposed |
| [0007](0007-plugins-and-playbooks.md) | Capabilities are plugins (code), behaviours are playbooks (YAML) | proposed |
| [0008](0008-license.md) | Apache-2.0 | proposed |
| [0009](0009-memory-provenance.md) | Memory: trust tiers, provenance at write time, background consolidation, verifiable forgetting | proposed |
| [0010](0010-turn-handling.md) | Turn handling: queue modes, ambient room events, private final text, pending context | proposed |
| [0011](0011-model-roles-resilience-audit.md) | Model roles, failover, compaction and a content-free audit ledger | proposed |
| [0012](0012-trust-model-execution-isolation.md) | Trust model and execution isolation: what Space isolation does and does not protect | proposed |
| [0013](0013-gateway-health-and-outbound-governor.md) | Gateway session health, relink safety and an outbound governor | proposed |

Template: [`template.md`](template.md).
