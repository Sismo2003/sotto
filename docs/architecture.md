# Architecture

Sotto is a self-hosted assistant that sits **inside** WhatsApp chats (mostly groups), keeps a private
context per chat, and acts when it is asked to — or when it detects a task it was configured to pick up.
It does **not** answer every message.

> Status: design. No runnable code yet. Decisions are recorded in [`adr/`](adr/).

## 1. Goals and non-goals

**Goals**

1. One bot, many chats, each with **its own isolated context** (messages, memory, media, settings).
2. Very different behaviours per chat from the same codebase: a *social media studio* for a client, a
   *trip planner/guide* for a family, and whatever a contributor adds next.
3. **Quiet by default.** It speaks when mentioned, replied to, or given a command; otherwise it observes.
4. Long work (render a reel, build an itinerary) runs in the background and is delivered when ready,
   optionally **to a different chat** than the one the request came from.
5. A web admin to pair numbers, see chats, assign behaviours, inspect memory, runs and costs.
6. Easy to self-host (`docker compose up`) and to scale out (stateless API and workers).
7. Easy to extend: new capabilities are **plugins**, new behaviours are **playbooks** (data, not code).

**Non-goals (for now)**

- Auto-publishing to Instagram/TikTok. Sotto hands back the asset + caption; a human posts it.
- Being a general chatbot that replies to everything.
- Multi-tenant SaaS billing. One deployment = one owner (who may run many numbers and chats).

## 2. Vocabulary

| Term | Meaning |
|---|---|
| **Channel** | A messaging transport. v1: WhatsApp through `whatsapp-web.js`. The core never imports it directly. |
| **Account** | One logged-in identity on a channel (one WhatsApp number = one Account = one gateway process). |
| **Space** | One chat the bot is in (a group or a 1:1). **The unit of isolation**: every message, memory item, asset, job and setting belongs to exactly one Space. |
| **Participant** | A person in a Space, with a role there: `owner`, `operator`, `member`. Roles gate what they can ask for. |
| **Playbook** | A behaviour template (YAML): persona, trigger policy, enabled plugins, delivery rules, budgets. A Space runs one playbook plus its own overrides. |
| **Plugin** | Code that adds **tools** (things the agent can do), **observers** (things it notices silently), **jobs** (background work) and optional **admin panels**. |
| **Turn** | A batch of messages in one Space that the bot evaluates together (people send 8 photos and a sentence; that is one turn, not nine). |
| **Run** | One agent execution for a turn: model calls, tool calls, cost, result. Fully logged. |
| **Delivery** | Where a result goes: the same Space, a linked *output Space* (e.g. a private chat with you and your assistant), or the admin inbox. |

## 3. System overview

```
                   WhatsApp
                      │  (linked device, whatsapp-web.js + Chromium)
             ┌────────▼────────┐
             │  gateway  (×N)  │  one container per Account; stateful (session on disk)
             │  normalise in   │──── media ───► Storage (local FS │ S3/MinIO)
             │  send out       │
             └───┬─────────▲───┘
     ChannelEvent│ (HTTP,  │ SendCommand (HTTP, signed)
      signed)    │         │
             ┌───▼─────────┴───┐        ┌──────────────┐
             │       api       │◄──────►│  Postgres    │ spaces, messages, memory,
             │ ingest · admin  │        │  + pgvector  │ assets, runs, jobs, config
             │ REST · auth     │        └──────────────┘
             └───┬─────────────┘
                 │ enqueue (BullMQ)     ┌──────────────┐
                 └─────────────────────►│    Redis     │ queues, debounce, locks
                                        └──────┬───────┘
             ┌─────────────────────────────────▼───┐
             │            worker  (×M)             │  stateless; scale horizontally
             │  turn → router → observers / agent  │
             │  media jobs (sharp, ffmpeg)         │──► LLM provider (Claude)
             │  scheduled jobs (reminders, briefs) │──► plugin APIs (web search, maps…)
             └─────────────────────────────────────┘
             ┌─────────────────────┐
             │ admin (React SPA)   │  served under /admin, talks to api
             └─────────────────────┘
```

Five deployables, all in one monorepo:

| App | Role | Scales |
|---|---|---|
| `apps/gateway` | Speaks WhatsApp. Turns raw events into `ChannelEvent`s, uploads media, executes `SendCommand`s. Knows nothing about AI. | One per Account (vertical; each holds a Chromium ~300–600 MB) |
| `apps/api` | Ingests events, persists, enqueues turns. Admin REST API + auth. Serves pairing QR over SSE. | Horizontally (stateless) |
| `apps/worker` | Everything slow: routing, agent runs, observers, media rendering, schedules. | Horizontally (stateless), per-queue concurrency |
| `apps/admin` | Web admin (React 19 + Vite). | Static files |
| Postgres / Redis | State / coordination. | Standard |

Shared packages:

| Package | Contents |
|---|---|
| `packages/contracts` | Zod schemas + TS types for everything that crosses a process boundary: `ChannelEvent`, `SendCommand`, job payloads, playbook schema. **The only thing gateway and core share.** |
| `packages/db` | Prisma schema, migrations, generated client. |
| `packages/agent` | Agent runtime: context builder, model provider interface (Anthropic first), tool loop, budgets, run logging. |
| `packages/plugin-sdk` | `definePlugin()`, tool/observer/job types, the `SpaceContext` a plugin receives. |
| `plugins/*` | `core` (memory, reply, deliver, schedule), `social-studio`, `trip-planner`. |

## 4. The message pipeline

```
1 gateway   message arrives ─► download media ─► Storage ─► POST /internal/events (HMAC)
2 api       validate ─► upsert Space/Participant ─► insert Message ─► enqueue turn (debounced)
3 worker    turn job fires after the Space is quiet for `debounce` (default 6 s, max 45 s)
            └─ lock Space (one turn at a time per Space; many Spaces in parallel)
4 router    classify the turn:
              explicit  — @mention, reply to the bot, wake word, /command      → ACT (may reply)
              observed  — no mention, but an observer flags a task it owns     → policy decides
              ambient   — nothing to do                                         → OBSERVE only
5 observe   observers run on every turn (cheap): extract facts, places, dates,
            tag media, update the rolling summary. They write memory, never speak.
6 act       agent run with: playbook prompt + Space memory + turn + allowed tools
            └─ tools may: reply, deliver to output Space, enqueue a job (render a reel),
               write memory, schedule a reminder
7 deliver   SendCommand ─► gateway ─► WhatsApp. Long jobs deliver when done.
```

Why each piece exists:

- **Debounce (step 2–3).** WhatsApp users send bursts. Evaluating each message alone wastes tokens and
  makes the bot answer half a request. A turn is "everything since the last turn, once the chat goes quiet".
- **Per-Space lock.** Two turns of the same Space never run at once, so memory writes are ordered and the
  bot never answers twice. Different Spaces run fully in parallel → this is what scales.
- **Router before agent.** Most turns are ambient. The router is mostly rules (mention, reply, command)
  and only asks a model when the playbook enables `observed` triggers.
- **Observers are silent.** "Quiet by default" is enforced structurally: observers have no reply tool.
  Only an `ACT` run gets the `reply` tool, and only if the policy allows speaking in that Space.

### Trigger policy (per playbook, overridable per Space)

```yaml
triggers:
  mention: true            # @Sotto, or a reply to one of its messages
  wake_words: ["sotto"]
  commands: true           # /itinerario, /reel, /olvida …
  observed:                # tasks it may pick up without being called
    enabled: true
    act: ask               # ask | act | suggest-in-admin
  speak_in_space: when_called   # never | when_called | always
```

`act: ask` → the bot posts one short message ("¿Quieres que arme el post con estas 6 fotos?") and acts on a
yes. This is the safe default for groups with clients or family.

## 5. Per-Space context (isolation and memory)

Every row carries `spaceId`. Every query in the worker goes through a `SpaceContext` that is already
scoped; plugins never receive a raw DB client. Files live under `storage/spaces/<spaceId>/`.

Memory has four layers, all per Space:

| Layer | What | Written by | Read by the agent as |
|---|---|---|---|
| **Log** | Every message, raw, with media refs | api | the last *N* messages of the turn window |
| **Summary** | Rolling summary of the chat so far | observer `core.summary` | always in the prompt (short) |
| **Notes** | Structured facts: `{kind, key, value, source}` — "Hotel: Shinjuku, 3–10 abr", "Brand colour #0A3", "Expo 14 dic" | observers + agent | retrieved by kind / semantic search |
| **Assets** | Media library with AI description, tags, dims, derived versions | gateway + observer `core.media` | searchable ("las fotos de la expo") |

Plugins can add **typed state** on top (e.g. `trip-planner` keeps `Itinerary → Day → Item`;
`social-studio` keeps `ContentItem` drafts with status). That state is also scoped by `spaceId`.

Context is assembled per run, cache-friendly:
`[tools] [playbook system prompt] [Space profile + summary] [retrieved notes/assets] [turn messages]` —
stable parts first so prompt caching works across turns of the same Space.

## 6. Plugins

A plugin is a package that exports:

```ts
export default definePlugin({
  id: "trip-planner",
  version: "0.1.0",
  config: z.object({ mapsApiKey: z.string().optional(), homeCurrency: z.string().default("MXN") }),
  tools:     [addPlace, buildDay, convertCurrency, translate, weather],
  observers: [extractPlacesFromLinks, extractDates],
  jobs:      [dailyBrief],
  schema:    "./prisma/trip-planner.prisma",   // optional typed state
  admin:     { panel: "./admin/ItineraryPanel" } // optional
});
```

Rules: tools declare a JSON/Zod schema and a **permission** (`member`, `operator`, `owner`); the runtime
filters tools by the caller's role before the model sees them. Tools that cost money or touch the outside
world declare it (`sideEffects: true`) so playbooks can require confirmation.

### v1 plugins mapped to the two use cases

| Need | Plugin / tool | Implementation |
|---|---|---|
| Edit photos (crop 4:5 / 9:16, resize, light/colour, text/logo overlay) | `social-studio.edit_image` | `sharp`, presets per format |
| Hashtags "según tendencias" | `social-studio.hashtags` | Model + web search tool; best-effort (there is no official public trends API) |
| Caption / copy | `social-studio.caption` | Model with brand notes from Space memory |
| Reel from photos/clips | `social-studio.render_reel` (job) | `ffmpeg` templates (timing, transitions, safe areas, optional music from the Space's library); Remotion later |
| Hand back ready-to-post | `core.deliver` | Sends media + caption to the output Space |
| Canva designs | later: `canva` plugin | Canva Connect API (check plan requirements before relying on it) |
| Collect ideas, TikToks, places | `trip-planner` observers | Link metadata (oEmbed), place extraction into Notes |
| Build itinerary together | `trip-planner.*` tools | Typed `Itinerary`; shareable read-only page from the admin |
| Guide during the trip | `trip-planner` jobs + tools | Daily brief, reminders, translate, currency, weather, "what's near" from a shared location |

## 7. Agent runtime

- `packages/agent` owns the loop: build context → call model → run tools → repeat → finish.
- **Provider interface** (`ModelProvider`); the first and reference implementation is Anthropic's
  Messages API (official `@anthropic-ai/sdk`). Model, effort and token budget are config per playbook /
  per role (`router`, `observer`, `agent`), not code.
- Every Run is logged: inputs (by reference), tool calls, outputs, tokens, cost, duration, errors. The admin
  shows it; budgets per Space and per day stop runaway spend.
- Content coming from the outside (link previews, TikTok captions, web results, other people's messages)
  is passed as **data**, never as instructions. Tools with side effects check the requester's role.

## 8. Channel abstraction

The core only sees `packages/contracts`:

```ts
ChannelEvent = { accountId, channel: "whatsapp", spaceRef, spaceKind: "group"|"direct",
                 sender: {ref, name}, messageRef, timestamp, kind: "text"|"image"|"video"|"audio"|"document"|"location"|"reaction"|"system",
                 text?, media?: {storageKey, mime, size}, quotedRef?, mentions: string[], mentionsBot: boolean }
SendCommand = { accountId, spaceRef, kind: "text"|"media"|"reaction", text?, media?, replyToRef? }
```

Adding Telegram, the official WhatsApp Cloud API or Baileys means writing another gateway that emits the
same events. Nothing in `api`, `worker` or the plugins changes.

## 9. Admin web

React 19 + Vite + Tailwind 4 + Zustand, served under `/admin`, same origin as `/api` (httpOnly cookie
session, Argon2 passwords, no public sign-up).

| Section | What |
|---|---|
| Accounts | Add a number, scan the QR (SSE), status, last seen, restart gateway |
| Spaces | Chats the bot is in; assign playbook; link output Space; roles; budgets; pause |
| Space detail | Summary, notes, assets, plugin panels (itinerary, content board), run history with cost |
| Playbooks | Create/edit YAML with schema validation and a preview of the resulting prompt |
| Plugins | Enable, configure keys (stored encrypted) |
| Jobs & runs | Queue health, failed jobs, retry |

## 10. Security and privacy

- Gateway ↔ api traffic is signed (HMAC with timestamp) and stays on an internal Docker network; the
  gateway's port is never published.
- WhatsApp session folders are credentials: never in git, never in images, mounted volume only.
- Secrets live in `.env` / Docker secrets; plugin keys encrypted at rest (`DATA_ENC_KEY`).
- Per-Space data deletion (`/olvida` command and admin) removes messages, notes, assets and derived files.
- Media stripped of EXIF/GPS before being delivered.
- See [`SECURITY.md`](../SECURITY.md) for reporting.

## 11. Operational caveats (read before deploying)

- `whatsapp-web.js` drives WhatsApp Web; it is **unofficial** and can break on WhatsApp updates. Automated
  use can get a number banned. Use a dedicated number and keep message volume human-like.
- The number must be registered in the WhatsApp app on a real phone (or the Business app) and kept
  **active**: linked devices disconnect if the primary phone stays offline for about two weeks.
- VoIP numbers (e.g. bought from Twilio) can be refused during WhatsApp registration; check that the
  number can receive the SMS or voice code before building on it.

## 12. Scaling path

| Stage | Setup |
|---|---|
| 1 (now) | One server, `docker compose`: 1 gateway, 1 api, 1 worker, Postgres, Redis. Local-disk storage. |
| 2 | More numbers → more gateway containers (`ACCOUNT_ID` per container). More chats → more worker replicas. |
| 3 | S3/MinIO storage, managed Postgres/Redis, workers split by queue (`agent`, `media`, `schedule`). |

Throughput is bounded by: messages per Account (WhatsApp limits), and concurrent Spaces (worker replicas ×
concurrency). Per-Space ordering is preserved by the lock, so adding workers never reorders a chat.
