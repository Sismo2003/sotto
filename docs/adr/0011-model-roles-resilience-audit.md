# 0011 — Model roles, failover, compaction and a content-free audit ledger

- Status: proposed
- Date: 2026-12-11

## Context
Self-hosters will mix providers (ADR 0005): a strong hosted model for the agent, a small or local one for
routing and observation. Local endpoints fail, truncate context and return malformed tool calls. Long chats
outgrow any context window. Operators need to answer "what did the bot do and when" without us storing
private content a second time. (Ideas studied from OpenClaw's model failover, compaction, decision models and
audit ledger.)

## Decision
1. **Four model roles**, each configurable (`provider:model`, effort, max tokens, fallbacks):
   `router`, `observer`, `decision`, `agent`. `decision` evaluates evidence against a rubric and returns a
   **typed answer** (a choice, a score 0–1, or a boolean) validated with Zod; router and observer
   classifications use it. It is the role small/local models handle best. `ctx.decide()` exposes it to plugins.
2. **Failover.** Each role has an ordered `fallbacks` list. Retryable errors (timeout, 5xx, rate limit,
   connection refused, context overflow) move to the next candidate; a provider that failed is put on a short
   cooldown so it is not retried every turn, and a primary is re-probed periodically. A fallback is recorded
   in the `Run` and, when it changes behaviour a user would notice, announced once to the admin (never spammed
   in the chat). Non-retryable errors (auth, invalid request) do not cascade.
3. **Compaction.** When the assembled context nears the model's window (`compaction.triggerRatio`, default
   0.8) or the provider reports overflow, older turns are summarised into the Space summary and recent ones
   kept (`keepRecentTokens`). Tool call/result pairs are never split. A `memory flush` runs first (ADR 0009).
   The summariser may be a different model (`compaction.model`). The full log stays in Postgres.
4. **Malformed output tolerance.** Tool-call arguments are validated with Zod; on failure the runtime returns
   the validation error to the model once, then aborts the run cleanly (no side effect executed).
5. **Content-free audit ledger.** Table `AuditEvent` records metadata only: time, Space, run, actor kind,
   action (`run.start`, `tool.call`, `message.inbound`, `message.outbound`, `memory.forget`, `config.change`),
   status and a normalised outcome code. **Never** message text, prompts, tool arguments/results, file names or
   URLs. The admin "Run inspector" joins it with `Run` (which stores references, not content). Message-level
   auditing is opt-in (`audit.messages`). Retention is configurable.
6. **Recommended-models catalogue.** The repo ships `packages/agent/models.json`: for well-known models,
   capabilities (tools, vision, structured output, context window) and which roles they are recommended for.
   Users may override it in config.

## Consequences
- Resilient to flaky local models without custom code per provider.
- A weak model in `router`/`observer` is safe by construction (typed output, no reply tool).
- Cost accounting must cover fallbacks and the summariser.
- The catalogue is maintained by hand and must not invent prices: unknown → `null`.

## Alternatives considered
- One model for everything — simple, expensive and fragile with local models.
- Store full prompts in the audit log — duplicates private chat content and enlarges the privacy surface.
- Silently truncate history on overflow — loses context without a summary.
