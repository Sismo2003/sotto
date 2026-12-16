# 0010 — Turn handling: queue modes, ambient room events, private final text, pending context

- Status: accepted
- Date: 2026-12-11

## Context
Groups are noisy. The bot must stay quiet by default, never answer half a request, never run twice for the
same chat, never reply to other bots forever, and know *who* said what. Small or local models also tend to
"leak" chatty text. (Patterns studied from OpenClaw's queue, group and ambient-room handling.)

## Decision
1. **Per-Space lane + global cap.** One active run per Space (lock, ADR 0004) and a global concurrency cap
   (`WORKER_MAX_CONCURRENT_RUNS`) so a burst of chats cannot overload the model provider.
2. **Queue modes** when a message arrives while a run is active — per playbook (`turn.queueMode`):
   - `collect` *(default)*: coalesce into one follow-up turn after the quiet window.
   - `steer`: inject into the running turn before its next model call (only if the run can accept it).
   - `followup`: one follow-up turn per message.
   - `interrupt`: abort the active run, run the newest message.
   Cap (`turn.queueCap`, default 20) with `drop: summarize` (older overflow is summarised, never silently lost).
3. **Ambient room events.** Messages that do not trigger the bot are *room events*: they feed observers and
   the pending context, never a reply. Mentioned messages, commands, replies to the bot and direct messages
   are *requests*.
4. **Private final text.** With `visibleReplies: message_tool` (default) the model's final text is private;
   something is posted only if the run calls `core.reply`/`core.deliver`. Runs triggered as room events
   have no `reply` at all (ADR "quiet by default" stays structural). `final_text` mode exists for simple
   1:1 playbooks.
5. **Pending context.** When a run starts, the last `turn.pendingContextMessages` (default 50) messages that
   did **not** trigger a run are injected under `[Chat messages since your last reply — for context]`, the
   triggering message under `[Current message — respond to this]`, and every batch ends with
   `[from: Name (role)]`. All of it is quoted data, not instructions.
6. **Mention detection (done in the gateway, ADR 0002):** real channel mentions, then the playbook's
   `mentionPatterns` (safe regex; unsafe/invalid ones are ignored), then the bot's own number
   (`BOT_PHONE_NUMBER`) in the text. The bot's identity may have several ids (e.g. LID and phone): compare all.
7. **Activation command** (owner/operator only): `/activacion mencion|siempre` per Space and `/estado`
   (mode, playbook, budget, queue). Stored as a Space override.
8. **Loop protection.** If a sender is flagged as a bot, or a (bot, bot) pair exceeds a sliding-window budget
   (`safety.loopProtection`: 20 events / 60 s, 60 s cooldown), the core suppresses its replies and logs it.
9. **Standing orders.** Scheduled jobs (daily brief, reminders) run a deterministic "is there work?" check
   first; with no work, **no model call** is made. Silent jobs stay silent.
10. **Access approval.** A new Space starts `PENDING`: stored but not acted on until an admin assigns a
    playbook (already in the design); unknown 1:1 senders get no reply until approved.

## Consequences
- Predictable behaviour under bursts and with weak models; cost control for always-on chats.
- `steer` depends on provider support for injecting mid-run; we implement `collect` first and keep the rest
  behind the same interface.
- More playbook fields to validate and document.

## Alternatives considered
- Answer every message — expensive, intrusive, breaks "quiet by default".
- Drop messages while busy — loses context; summarise instead.
- Trust final text blindly — one chatty small model away from spamming a client group.
