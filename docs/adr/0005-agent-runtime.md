# 0005 — Self-hosted agent loop, provider-agnostic (cloud or local models)

- Status: accepted
- Date: 2026-12-11

## Context
Each run needs tools that live in our infrastructure (channel send, local media, per-Space DB), per-Space
budgets and full run logs in our admin. Self-hosters must be able to use **the provider that suits them**:
a hosted API (MiniMax, Anthropic, OpenRouter, ...) or a **local model** (Ollama, vLLM, LM Studio).
The maintainer plans to start with MiniMax or open models.

## Decision
`packages/agent` runs the tool loop itself behind a `ModelProvider` interface, with no vendor assumed:

- Adapters: **`openai-compatible`** (any `/v1/chat/completions` endpoint with tool calling: Ollama, vLLM,
  LM Studio, llama.cpp server, OpenRouter, and hosted providers that expose that API such as MiniMax —
  verify each provider's compatibility when implementing) and **`anthropic`** (native Messages API).
  More adapters can be contributed.
- Configuration, not code: `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, optional
  `LLM_MODEL_LIGHT` (router/observers). A playbook says `model: default` or `<provider>:<model>` per role
  (`router`, `observer`, `agent`); the admin can override. Switching provider never requires a code change.
- **Capabilities per model** (`tools`, `vision`, `structuredOutput`, `contextWindow`) are declared in config
  because small/local models differ a lot. If a model has no native tool calling, the runtime falls back to
  a constrained JSON tool protocol validated with Zod; the router and observers are written to work with
  small models (short prompts, structured output).
- Cost: provider price table is optional; local models cost `0`. Budgets are enforced in **tokens** and,
  when prices are known, in USD.
- Prompt caching is used when the provider supports it; the stable-first context order is kept regardless.
- Web search is a tool (provider server tool when available, otherwise a plugin); its results are data.

## Consequences
- Full control of permissions, budgets, logging and Space scoping, whatever the model.
- We own the loop's edge cases (retries, truncation, malformed tool calls from weaker models) and must test
  them against at least one local model in CI-optional tests.
- Quality varies by model; docs must say which roles tolerate small models (router/observer) and which need
  a strong one (agent, social-studio captions).
- No default vendor in code: a fresh install must be configured before the bot can think.

## Alternatives considered
- Anthropic-only (previous draft) — simplest, but locks users to one paid vendor.
- Anthropic Managed Agents — hosted loop; our tools are local to the deployment, so most work returns to us.
- A heavy multi-provider framework — extra abstraction; two adapters cover the real cases.
