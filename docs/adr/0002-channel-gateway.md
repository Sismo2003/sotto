# 0002 — WhatsApp through a separate gateway behind a channel contract

- Status: proposed
- Date: 2026-12-11

## Context
The official WhatsApp Business Platform is hard to get approved for group use. `whatsapp-web.js` works
(the maintainer already runs it in Docker) but is unofficial, stateful (Chromium + session on disk) and can
break when WhatsApp changes.

## Decision
`apps/gateway` is the only code that imports `whatsapp-web.js`. It runs one Account per container,
normalises events into `ChannelEvent` (`packages/contracts`), stores media, and executes `SendCommand`s.
It talks to the api over HTTP signed with HMAC on an internal network; its port is not published.

## Consequences
- The brain (api/worker/plugins) is channel-agnostic: Baileys, the Cloud API or Telegram are new gateways.
- A WhatsApp breakage only takes down the gateway; queued turns resume when it is back.
- Gateways scale by number, not by load; each costs a Chromium instance.

## Alternatives considered
- Bot logic inside the wwebjs process — simplest, but couples AI code to an unstable dependency and
  makes scaling and testing hard.
- Baileys (no browser, lighter) — good candidate for a second gateway; not the default because the
  maintainer's working setup is wwebjs.
- Official Cloud API — the right long-term option for businesses; group support and approval are the blocker.
