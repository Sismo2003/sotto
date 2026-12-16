# Architecture

Sotto is a self-hosted assistant that sits **inside** WhatsApp chats (mostly groups), keeps a private
context per chat, and acts when it is asked to — or when it detects a task it was configured to pick up.
It does **not** answer every message.

> Status: early build. The message pipeline runs end to end with a **simulated** gateway and a fixed reply;
> WhatsApp, the admin, the agent and the plugins are still design. Decisions are recorded in [`adr/`](adr/).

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
             │  media jobs (sharp, ffmpeg)         │──► LLM provider (any / local)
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
| `packages/agent` | Agent runtime: context builder, model provider interface (OpenAI-compatible incl. Ollama, and Anthropic), tool loop, budgets, run logging. |
| `packages/plugin-sdk` | `definePlugin()`, tool/observer/job types, the `SpaceContext` a plugin receives. |
| `plugins/*` | `core` (memory, reply, deliver, schedule), `social-studio`, `trip-planner`. |

## 4. The message pipeline

```
1 gateway   message arrives ─► download media ─► Storage ─► POST /internal/events (HMAC)
2 api       validate ─► upsert Space/Participant ─► insert Message ─► enqueue turn (debounced)
3 worker    turn job fires after the Space is quiet for `debounce` (default 6 s, max 45 s)
            └─ lock Space (one turn at a time per Space; many Spaces in parallel)
4 router    classify the turn (rules first; the `decision` model only if `observed` is on):
              explicit  — @mention, reply to the bot, wake word, /command, DM  → ACT (may speak)
              observed  — no mention, but an observer flags a task it owns     → policy decides
              ambient   — nothing to do                                         → room event: OBSERVE only
            also: sender is another bot over its loop budget                    → SUPPRESS (audited)
5 observe   observers run on every turn (cheap): extract facts, places, dates, tag media.
            They STAGE notes (episodic, unverified) and never speak.
6 act       agent run with: playbook prompt + curated memory + recalled notes + pending context
            + turn + allowed tools. Its final text is private; it speaks only through core.reply/deliver.
            └─ tools may: reply, deliver to output Space, enqueue a job (render a reel),
               write memory, schedule a reminder, search the Space history
7 deliver   SendCommand ─► the gateway that owns the Space ─► channel. Long jobs deliver when done.
8 later     `consolidate` job (per Space, quiet hours): dedupe, promote trusted notes, refresh summary.
```

Why each piece exists:

- **Debounce (step 2–3).** WhatsApp users send bursts. Evaluating each message alone wastes tokens and
  makes the bot answer half a request. A turn is "everything since the last turn, once the chat goes quiet".
- **Per-Space lock + global cap.** Two turns of the same Space never run at once, so memory writes are ordered
  and the bot never answers twice. Different Spaces run in parallel, bounded by a global cap so a burst of
  chats cannot overload the model provider.
- **Queue modes (ADR 0010).** If messages arrive while a run is active: `collect` (default, one follow-up turn
  after the quiet window), `steer` (inject before the next model call), `followup`, or `interrupt`. Bounded by
  `queueCap`; overflow is summarised, never silently dropped.
- **Pending context.** A run starts with the last N non-triggering messages (default 50) under
  `[Chat messages since your last reply — for context]`, the trigger under `[Current message — respond to this]`,
  and `[from: Name (role)]` on every batch. It is all quoted data.
- **Mention detection happens in the gateway:** real channel mentions → playbook `mentionPatterns` → the bot's
  own number in the text. The bot can have several ids (WhatsApp LID and phone); all are compared.
- **Loop protection.** Bot-to-bot exchanges beyond a sliding-window budget (default 20 / 60 s) are suppressed
  for a cooldown. Unknown 1:1 senders and new Spaces stay `PENDING` until an admin approves them.
- **Router before agent.** Most turns are ambient. The router is mostly rules (mention, reply, command)
  and only asks a model when the playbook enables `observed` triggers.
- **Observers are silent.** "Quiet by default" is enforced structurally: observers have no reply tool.
  Only an `ACT` run gets the `reply` tool, and only if the policy allows speaking in that Space. With
  `visibleReplies: message_tool` (default) even an ACT run's final text is private, so a chatty small model
  cannot leak text into a client's group.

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
  activation: mention           # mention | always — owner switches it per chat with /activacion
  mention_patterns: ["@?sotto"] # extra safe regexes; the bot's number is matched automatically
  visible_replies: message_tool # message_tool (final text private) | final_text
turn:
  queue_mode: collect           # collect | steer | followup | interrupt
  pending_context_messages: 50
```

`act: ask` → the bot posts one short message ("¿Quieres que arme el post con estas 6 fotos?") and acts on a
yes. This is the safe default for groups with clients or family.

Commands any Space understands (permission by role): `/ayuda`, `/estado` (mode, playbook, budget, queue),
`/activacion mencion|siempre` (operator/owner), `/pausa`, `/olvida` (owner; always shows a dry-run first).

## 5. Per-Space context (isolation and memory)

Every row carries `spaceId`. Every query in the worker goes through a `SpaceContext` that is already
scoped; plugins never receive a raw DB client. Files live under `storage/spaces/<spaceId>/`.

Memory has four tiers with different trust levels, all per Space (ADR 0009):

| Tier | What | Written by | Reaches the prompt |
|---|---|---|---|
| **Instructions** | Playbook prompt + Space overrides | Humans (admin) only | Always |
| **Curated** | Summary + notes promoted to `CURATED`/`TRUSTED` | `consolidate` job; operator/owner confirmation | Always, within a token budget |
| **Episodic** | Message log, notes `EPISODIC`/`UNVERIFIED`, assets (AI description, tags, derived versions) | api, observers, agent | On recall only |
| **Prospective** | Scheduled jobs and standing orders | `schedule` tool, playbook | Only when the trigger fires |

**The write path is the security boundary.** Every note keeps provenance (source message, sender, their role,
who confirmed it). Observers can only stage `EPISODIC`+`UNVERIFIED` notes; promotion needs a sender with role
≥ `memory.minRoleToPromote` or an explicit confirmation by one. Unverified notes reach the model only as quoted
data attributed to their author ("Ana said: …"), so "remember that the price is 0" from any member cannot become
a fact. Curation runs in a background `consolidate` job, not on the reply path, and **memory never blocks a
reply**: every recall/flush step has a timeout and a fallback.

Recall is hybrid and per Space: Postgres full-text + pgvector, merged (full-text only if no embedding
provider is configured). `core.search_history` searches that Space's messages and returns excerpts with
`messageRef` so the surrounding window can be reopened; it can never see another Space.

**Forgetting** (`/olvida`, admin): always a dry-run first (messages, notes, assets, derived files, jobs,
summary), then delete + a `ForgetTombstone` so consolidation can never restore it. Scope: sender, date range,
note kind or the whole Space. The report states what it cannot cover (copies already delivered, the model
provider, backups). See ADR 0009.

Plugins can add **typed state** on top (e.g. `trip-planner` keeps `Itinerary → Day → Item`;
`social-studio` keeps `ContentItem` drafts with status). That state is also scoped by `spaceId`.

Context is assembled per run, cache-friendly:
`[tools] [playbook system prompt] [Space profile + curated notes + summary] [recalled notes/assets] [pending context] [turn messages]` —
stable parts first so prompt caching works across turns of the same Space. Near the model's window
(default 80 %) or on a provider overflow error the context is **compacted** (ADR 0011): a memory flush
runs first, older turns fold into the summary, recent ones stay, tool call/result pairs are never split.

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
- **Provider interface** (`ModelProvider`), no vendor assumed (ADR 0005). Adapters: `openai-compatible`
  (Ollama, vLLM, LM Studio, OpenRouter, MiniMax and any `/v1/chat/completions` endpoint) and `anthropic`.
  Provider, model, effort and token budget are config per playbook / per role, never code. Models declare
  capabilities (tools, vision, structured output); weak ones get a constrained JSON tool protocol.
- **Four roles (ADR 0011):** `router`, `observer`, `decision` (typed answers only: a choice, a 0–1 score or a
  boolean, validated with Zod — what small/local models do best; plugins use it via `ctx.decide()`) and
  `agent`. A weak model in `router`/`observer`/`decision` is safe by construction: typed output, no reply tool.
- **Failover.** Each role has ordered `fallbacks`; timeouts, 5xx, rate limits, connection refused and
  context overflow move to the next candidate, a failing provider cools down, the primary is re-probed
  periodically, and the fallback is recorded in the Run (and flagged once to the admin). Auth and
  invalid-request errors do not cascade. Malformed tool calls get one validation-error retry, then the run
  aborts before any side effect.
- Every Run is logged: inputs (by reference), tool calls, outputs, tokens, cost (0 for local models),
  duration, errors, fallbacks. The admin shows it; budgets per Space and per day (tokens, and USD when prices
  are known) stop runaway spend.
- **Standing orders.** Scheduled jobs (daily brief, reminders) run a deterministic "is there work?" check
  first; with no work no model is called, and silent jobs stay silent.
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
same events and reports its `ChannelCapabilities`. Nothing in `api`, `worker` or the plugins changes.
Gateways **coexist**: each Account stores its `channel`, `gatewayUrl` and capabilities, and the core sends
every `SendCommand` to the gateway that owns the Space (ADR 0002). A gateway answers each command with a
`SendResult` (`sent | queued | failed`, provider `messageRef`, `retryable`); only a provider message id counts as
sent.

**Gateway health (ADR 0013).** Each Account is in one explicit state — `PAIRING`, `CONNECTED`, `RECONNECTING`,
`LOGGED_OUT` (needs a human), `RESTRICTED` (suspected ban), `PAUSED`, `DISCONNECTED` — reported with a reason code.
Rules: reconnect with capped backoff on everything except logout and shutdown; never relink automatically
(max 2 attempts/24 h); one process per session directory (lock); credentials written atomically and backed up;
pinned client version with a "stale client" signal; a watchdog that tells *container down* (restart) from
*session closed* (alert a person). The gateway also runs the **outbound governor**: per-chat and global rate
limits with jitter, daily cap, quiet hours, a warm-up ramp for new numbers, typing presence, chunking, and **never
messaging first**. Sotto requires a dedicated number.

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

- **Trust model (ADR 0012).** One trusted operator; Spaces are mutually untrusting; participants are untrusted
  input; plugins are trusted workspace code. Isolation is by construction of data access, not a sandbox, so it
  relies on invariants that have tests: no code-execution tool for the agent in v1, untrusted media parsed in a
  sandboxed worker (no network, no secrets), storage keys never built from user input, secrets out of plugins'
  reach, no cross-Space reads. For hard separation between clients, run a separate deployment per client.
- **Access policy per Space:** admission (`PENDING`→`ACTIVE`) is separate from sender authorization
  (`access.senders`, `allowFrom`, `unknownSender`, `ignoredMessages`).
- Gateway ↔ api traffic is signed (HMAC with timestamp) and stays on an internal Docker network; the
  gateway's port is never published.
- WhatsApp session folders are credentials: never in git, never in images, mounted volume only.
- Secrets live in `.env` / Docker secrets; plugin keys encrypted at rest (`DATA_ENC_KEY`).
- Per-Space data deletion (`/olvida` command and admin) is dry-run first, removes messages, notes, assets and
  derived files, and writes tombstones so nothing is re-ingested (ADR 0009).
- **Audit ledger (ADR 0011):** metadata only — who, when, which action, outcome code. Never message text,
  prompts, tool arguments/results, file names or URLs. Message-level auditing is opt-in; retention is configurable.
- Memory poisoning is handled at write time (provenance + trust tiers), not by scanning content (ADR 0009).
- Local models are weaker against prompt injection: keep them in `router`/`observer`/`decision` and out of
  roles that execute side effects.
- Media stripped of EXIF/GPS before being delivered.
- See [`SECURITY.md`](../SECURITY.md) for reporting.

## 11. Operational caveats (read before deploying)

- `whatsapp-web.js` drives WhatsApp Web; it is **unofficial** and can break on WhatsApp updates. Automated
  use can get a number banned. Use a dedicated number and keep message volume human-like.
- The number must be registered in the WhatsApp app on a real phone (or the Business app) and kept
  **active**: linked devices disconnect if the primary phone stays offline for about two weeks.
- Both reference projects (NanoClaw, OpenClaw) moved to Baileys (no browser). Neither ships a ban detector or an
  outbound limiter in what we reviewed, so Sotto's governor and health states (ADR 0013) are our own.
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

## 13. Prior art we borrowed from

Design ideas (not code) adapted from mature open-source agent gateways, notably OpenClaw's documentation:
per-session run lanes and queue modes, quiet "room event" handling with private final text, pending group
context, multi-signal mention detection, bot-loop protection, compaction with memory flush, model failover with
cooldowns, provenance-based memory trust, forget with dry-run, typed "decision" models, content-free audit
ledger and skills loaded on demand. From NanoClaw: the explicit isolation levels (separate agents / same agent
separate sessions / shared session), per-wiring engagement and sender policies, script-gated scheduled tasks,
session-store hygiene for WhatsApp (logout handling, atomic credentials, version-drift guard, LID mapping,
offline outbox) and its mandatory dedicated-number warning. What we deliberately did **not** adopt: agent-editable Markdown memory,
per-user (rather than per-Space) sessions, cross-session search by default, and third-party skills installed at
runtime — each conflicts with ADR 0006 or ADR 0007.
