# Contributing to Sotto

Thanks for helping. Issues and pull requests may be written in **English or Spanish**.

## Right now

The project is in its **architecture phase**. The most useful contributions are comments on
[`docs/architecture.md`](docs/architecture.md) and the [ADRs](docs/adr/): open an issue titled
`design: …` pointing at the section.

## Ways to contribute (once code lands)

- **Playbooks** — new behaviours in YAML. Easiest way to start.
- **Plugins** — new tools/observers/jobs with `@sotto/plugin-sdk`. Open an issue first for new plugins.
- **Gateways** — another channel (Baileys, WhatsApp Cloud API, Telegram) emitting `@sotto/contracts` events.
- **Admin UI**, translations, docs.

## Rules that keep the project safe

1. **Space isolation is sacred.** Code never reads or writes across chats unless an explicit link allows it,
   and that path has a test.
2. **Quiet by default.** Observers never speak. Only explicit triggers (or a playbook that opts in) reply.
3. **No secrets, no personal data** in code, tests, fixtures, screenshots or issues: no phone numbers, chat
   exports, real names or real photos. Use fictional data (`+52 55 5555 01xx`, `example.com`).
4. **External content is data.** Text from links, captions, web pages and other people's messages must never
   be placed where the model treats it as instructions.
5. Keep dependencies minimal; discuss new ones in an issue.

## Before opening a pull request

- `npm run check:secrets` passes (also installed as a pre-commit hook with `npm run hooks`).
- Lint, types and tests pass for the workspaces you touched.
- Describe what changed and how you tested it. Screenshots for UI changes.

## Commits

[Conventional Commits](https://www.conventionalcommits.org): `feat(gateway): …`, `fix(agent): …`,
`docs(adr): …`. Imperative, ≤ 72 characters; the body explains why.

## Code of Conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).
