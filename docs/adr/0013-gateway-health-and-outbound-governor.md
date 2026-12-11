# 0013 — Gateway session health, relink safety and an outbound governor

- Status: proposed
- Date: 2026-12-11

## Context
Unofficial WhatsApp libraries can lose their session, be rejected after a protocol change, or have the number
restricted or banned. The two reference projects (NanoClaw, OpenClaw) both use Baileys and handle *session*
resilience well (reconnect rules, logout handling, auth-store locking, LID mapping, version drift) but, in the code
and docs reviewed, neither has an outbound send governor or a ban detector: their ban posture is "use a dedicated
number" plus staying quiet in groups. Our own wwebJs history shows a silent logout and a 17-hour silence that looked
healthy. We need explicit states and rules, and we need our own limiter.

## Decision
1. **Account state machine**, reported by the gateway as `account_status` (+ reason) and stored on `Account`:
   `PAIRING → CONNECTED ⇄ RECONNECTING`; `LOGGED_OUT` (needs a human to relink); `RESTRICTED` (suspected
   restriction/ban); `PAUSED` (operator or governor stopped sending); `DISCONNECTED` (gateway down).
2. **Reconnect policy.** Reconnect automatically on any close **except** logout and shutdown. Exponential
   backoff with jitter and a cap (never a tight loop). Never start a second connection while one is closing (a
   parallel init can truncate the credentials file). A reconnect storm (N closes in M minutes) moves the account
   to `PAUSED` and alerts the admin.
3. **Logout / suspected ban handling.** On logout the gateway stops sending, moves the auth directory to a
   dated backup (not deleted), reports `LOGGED_OUT` and waits for a human. Relinking is **rate-limited**
   (max 2 attempts/24 h, then `RESTRICTED` until an operator clears it) because repeated link attempts with stale
   or fresh credentials can trigger WhatsApp's "can't link new devices now" cooldown. Signals that raise
   `RESTRICTED`: forbidden (403) closes, logout shortly after a fresh link, a sudden rise in send failures, or
   the provider's explicit restriction message. All transitions are audited (ADR 0011). Close-reason codes are
   mapped in one table in the gateway (Baileys reasons such as 401 logged out, 403 forbidden, 408 timed out,
   411 multi-device mismatch, 428 closed, 440 replaced, 515 restart required — verify against the pinned version).
4. **One owner per auth directory.** The gateway takes a lock file (PID) on its session directory; a second
   process refuses to start (`owner_busy`). Stale locks are never reclaimed automatically. Credentials are
   written atomically and backed up before any relink.
5. **Version drift guard.** Unofficial clients break when WhatsApp rotates its web version. The gateway pins the
   client version, logs it at start, and the health check reports "client stale" on repeated protocol rejections
   (e.g. 405) instead of looping. Upgrades follow a documented checklist (`wiki/gateway`).
6. **Watchdog with two signals**: transport activity (frames) and application activity (messages). A quiet but
   connected account is healthy; restart only when transport stops. Distinguish *container down* (restart) from
   *session closed* (alert a human) — restarting never fixes a logout.
7. **Outbound governor** in the gateway (the only code that can send), configurable, all enforced before the
   library call: per-chat and global token buckets, minimum delay with jitter between sends, a daily cap, quiet
   hours, and a **warm-up ramp** for new numbers (low daily cap that grows over the first days — a community
   practice, not an API guarantee). Typing presence (`composing`) before text, chunking at the channel's
   `maxTextLength`. **Never message first**: the gateway refuses a send to a chat that has not written to the bot
   unless the Space was created by an inbound message or an explicit operator action.
8. **Delivery truth.** A `SendCommand` returns a `SendResult` (`sent | queued | failed`, provider `messageRef`,
   `retryable`, `reason`). Only a provider message id counts as sent; reactions and acks are not proof. Sends while
   reconnecting wait briefly for the new connection, then fail as retryable; the core retries with the same
   `commandId` (idempotent) and the gateway keeps a small offline outbox.
9. **Identity hygiene.** The gateway resolves LID↔phone, keeps group participant ids in the group's addressing
   mode, and compares the bot against **all** of its ids when detecting mentions.
10. **Dedicated number only.** Sotto lives in groups, so it requires a number used only by the bot. The gateway
    refuses to start in "shared personal number" mode and the admin shows the ban-risk warning when pairing.
11. **Group metadata is cached** (short TTL) to avoid hammering the server with repeated queries.

## Consequences
- Failures become explicit states with a human step where one is unavoidable, instead of silent zombies.
- We own a limiter and a state machine that neither reference project has; more code and tests.
- Warm-up and caps slow bursts on purpose: correctness for "stay alive" over throughput.
- Choosing the library (whatsapp-web.js vs Baileys) stays behind ADR 0002; this ADR applies to any WhatsApp gateway.

## Alternatives considered
- Rely on "use a dedicated number" only (what the references do) — no defence once the number is flagged.
- Auto-relink on logout — risks the linking cooldown and a worse restriction.
- Restart the container on every `ready:false` — masks logouts and creates reconnect loops.
