# 0002 — Channels through pluggable gateways behind a channel contract

- Status: accepted
- Date: 2026-12-11

## Context
The official WhatsApp Business Platform is hard to get approved for group use. `whatsapp-web.js` works
(the maintainer already ran it in Docker) but is unofficial, stateful (Chromium + session on disk) and can
break when WhatsApp changes. We also want to add other gateways later (Baileys, Cloud API, Telegram, ...)
**without touching the core**, and to run several of them at the same time.

## Decision
- A **gateway** is any process that speaks one channel and implements the contract in `packages/contracts`:
  it emits `ChannelEvent`, accepts `SendCommand`, and reports `ChannelCapabilities` (groups, media types,
  mentions, reactions, typing, edits, max text length). The core adapts to the capabilities; it never
  assumes WhatsApp.
- `apps/gateway` is the first one and the **only** code that imports `whatsapp-web.js`. One container per
  Account (`ACCOUNT_ID`, `CHANNEL`).
- **Coexistence.** The core is multi-account and multi-channel from day one:
  - `Account` has `channel`, `gatewayUrl` and `capabilities`; the core routes every `SendCommand` to the
    gateway of the Account that owns the Space (no global gateway URL).
  - A Space is unique per `(accountId, externalRef)`, so the same human group seen through two gateways is
    two Spaces (isolation holds, ADR 0006).
  - `channel` is a free identifier (`whatsapp`, `telegram`, ...), not a fixed enum.
- Transport: HTTP signed with HMAC (timestamp) on an internal network; gateway ports are never published.
- **Adding a gateway** = a new `apps/gateway-<channel>` (or an external process) that passes the contract
  test suite shipped in `packages/contracts`; no change in `api`, `worker` or plugins.

## Consequences
- The brain is channel-agnostic; a WhatsApp breakage only takes down that gateway, queued turns resume.
- Features a channel lacks are degraded by the core using capabilities (e.g. no typing indicator → skipped).
- Gateways scale by account, not by load; each WhatsApp one costs a Chromium instance.
- We must keep a contract test suite and version the contract (`v`).

## Alternatives considered
- Bot logic inside the wwebjs process — couples AI code to an unstable dependency.
- A single hard-wired WhatsApp gateway — cheaper now, a rewrite when the second channel arrives.
- Official Cloud API as the default — right long-term for businesses; group support/approval is the blocker.
  It becomes one more gateway when available.
