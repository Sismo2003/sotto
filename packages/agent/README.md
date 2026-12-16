# @sotto/agent

The agent runtime (ADR 0005). **Built so far: the rules-only `route()`.** The rest is design.

- `ModelProvider` interface, no vendor assumed: `providers/openai-compatible.ts` (Ollama, MiniMax, vLLM, OpenRouter, ...) and `providers/anthropic.ts`.
- `buildContext(space, turn)` — stable-first ordering for prompt caching:
  tools → playbook prompt → Space profile + summary → retrieved notes/assets → turn messages.
- `runAgent()` — tool loop, role-filtered tools, confirmation for `sideEffects`, budget checks, retries,
  refusal handling, full `Run` logging (tokens, cost, steps).
- `route(turn)` — rules first (mention, reply, wake word, command); a small model call only when the
  playbook enables observed triggers.
- External content (links, captions, web results) enters as quoted data, never as instructions.
