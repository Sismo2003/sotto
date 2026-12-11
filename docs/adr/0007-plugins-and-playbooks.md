# 0007 — Capabilities are plugins (code), behaviours are playbooks (YAML)

- Status: proposed
- Date: 2026-12-11

## Context
The two first use cases (social media studio, trip planner) share almost nothing except the pipeline.
Others will want different ones. Most differences between two deployments are configuration, not code.

## Decision
- **Plugin**: TS package using `packages/plugin-sdk` — tools, observers, jobs, optional typed state and
  admin panel. Versioned, reviewed, tested.
- **Playbook**: YAML validated by a Zod schema — persona/prompt, trigger policy, enabled plugins and their
  settings, delivery rules, budgets, models. Shipped examples in `playbooks/`; editable in the admin; a
  Space can override fields.

## Consequences
- New behaviour without code (a playbook); new capability with a small, isolated PR (a plugin).
- The plugin API is a public contract: breaking changes need a major version.

## Alternatives considered
- One big prompt per chat — no permissions, no typed state, impossible to test.
- Dynamic plugin loading from npm at runtime — security risk; plugins are workspace packages for now.
