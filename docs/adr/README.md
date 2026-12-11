# Architecture Decision Records

One file per decision. Status: `proposed` → `accepted` → (`superseded by NNNN`). A decision is changed by
writing a new ADR, not by editing an accepted one.

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-monorepo-typescript.md) | TypeScript monorepo with npm workspaces | proposed |
| [0002](0002-channel-gateway.md) | WhatsApp through a separate gateway (`whatsapp-web.js`) behind a channel contract | proposed |
| [0003](0003-postgres-prisma.md) | Postgres + pgvector + Prisma | proposed |
| [0004](0004-queues-bullmq.md) | Redis + BullMQ for turns, jobs and schedules | proposed |
| [0005](0005-agent-runtime.md) | Self-hosted agent loop on the Messages API, provider interface | proposed |
| [0006](0006-space-isolation.md) | The Space (chat) is the unit of isolation | proposed |
| [0007](0007-plugins-and-playbooks.md) | Capabilities are plugins (code), behaviours are playbooks (YAML) | proposed |
| [0008](0008-license.md) | Apache-2.0 | proposed |

Template: [`template.md`](template.md).
