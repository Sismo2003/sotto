# 0005 — Self-hosted agent loop on the Messages API, behind a provider interface

- Status: proposed
- Date: 2026-12-11

## Context
Each run needs tools that live in our infrastructure (WhatsApp send, local media, per-Space DB), per-Space
budgets, full run logs in our admin, and must run for self-hosters with their own API key.

## Decision
`packages/agent` runs the tool loop itself on Anthropic's Messages API using the official
`@anthropic-ai/sdk` (the reference provider). A `ModelProvider` interface keeps the door open for other
providers contributed later. Defaults: `claude-opus-5-5`, adaptive thinking, effort and token budget
configurable per role (`router`, `observer`, `agent`) and per playbook. Prompt caching with stable-first
context. Refusal handling with server-side fallbacks. Web search through the provider's server tool.

## Consequences
- Full control of tool permissions, budgets, logging and Space scoping.
- We own the loop's edge cases (retries, truncation, tool errors) and must test them.
- Running every observer turn on the top model costs more; model per role is a config decision for each
  deployment.

## Alternatives considered
- Anthropic Managed Agents (hosted loop + sandbox) — less code to own, but beta, adds session runtime
  billing, and our tools are local to the deployment (WhatsApp session, files, DB) so most work would come
  back to us as custom tools anyway. Worth revisiting for heavy jobs (e.g. research).
- Generic multi-provider frameworks — extra abstraction and dependency weight for the first provider.
