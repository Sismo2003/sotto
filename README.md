<p align="center">
  <img src="brand/logo.svg" width="140" alt="Sotto logo: a chat bubble with two eyes">
</p>

<h1 align="center">Sotto</h1>

<p align="center"><em>Hears everything. Tells no one.</em></p>

A self-hosted AI assistant that **lives inside your WhatsApp groups**. It follows the conversation, keeps a
separate memory for every chat, and acts when you ask, instead of answering every message.

> **Status: early build.** The message pipeline runs with a simulated chat and a fixed reply; no WhatsApp and no AI
> yet. Try it: [`CONTRIBUTING.md`](CONTRIBUTING.md#run-it-locally). Read [`docs/architecture.md`](docs/architecture.md) and the
> decisions in [`docs/adr/`](docs/adr/). Feedback on the design is the most useful contribution right now.

## What it is for

The same bot behaves differently in each chat, depending on the **playbook** you assign:

- **Social media studio.** A group with a client who sends photos, event dates and exhibitions. Sotto edits
  the photos to the right formats, writes captions and hashtags, renders reels when asked, and delivers the
  finished material to a separate team chat, ready to copy and publish by hand.
- **Trip planner and guide.** A family group planning a trip. Sotto quietly collects the places, TikToks and
  ideas people share, builds the itinerary with the group, and acts as a guide during the trip (today's
  plan, directions, translations, currency, weather). It speaks only when mentioned.

Write your own playbook in YAML, or a plugin in TypeScript to add new capabilities.

## How it works (short)

```
WhatsApp ⇄ gateway (whatsapp-web.js) ⇄ api ⇄ Postgres/Redis ⇄ workers (agent · media · schedules) ⇄ LLM
                                         └── admin web
```

- **Each chat is a Space** with isolated messages, memory, media and settings.
- **Quiet by default:** messages are batched into turns; the bot acts on mentions, replies, wake words and
  commands; silent observers keep memory up to date.
- **Plugins** add tools, observers and background jobs. **Playbooks** choose persona, triggers, plugins,
  delivery and budgets.
- **Web admin** to pair numbers by QR, assign playbooks, inspect memory, runs and costs.

## Important caveats

- WhatsApp access uses [`whatsapp-web.js`](https://wwebjs.dev), an **unofficial** client. It may break when
  WhatsApp changes, and automated accounts can be banned. Use a dedicated number. Sotto is not affiliated
  with WhatsApp or Meta.
- You need your own LLM API key. Runs cost money; set budgets per chat.
- The bot reads everything in the chats it joins. Tell the people in those chats.

## Repository layout

```
apps/       gateway · api · worker · admin
packages/   contracts · db · agent · plugin-sdk
plugins/    core · social-studio · trip-planner
playbooks/  example behaviours (YAML)
deploy/     production deployment example
docs/       architecture, ADRs, guides
```

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Issues and pull requests are welcome in **English or Spanish**.

## License

[Apache-2.0](LICENSE).
