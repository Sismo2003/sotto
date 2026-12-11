# Writing plugins and playbooks

> Draft — the SDK is not implemented yet. This page fixes the intended shape.

**Need a new behaviour?** Write a playbook (YAML) first: persona, triggers, which plugins, delivery, budgets.
See [`../playbooks/`](../playbooks/).

**Need a new capability?** Write a plugin:

```ts
import { definePlugin } from "@sotto/plugin-sdk";
import { z } from "zod";

export default definePlugin({
  id: "weather",
  version: "0.1.0",
  tools: [{
    name: "forecast",
    description: "Weather forecast for a city for the next 1–7 days. Use when someone asks about the weather or plans outdoor activities.",
    input: z.object({ city: z.string(), days: z.number().int().min(1).max(7).default(3) }),
    async run({ city, days }, ctx) {
      // call a weather API with config from ctx.settings; return small JSON
      return { city, days, daily: [] };
    },
  }],
});
```

Rules (also in `CONTRIBUTING.md`):

- Use only the `SpaceContext` you receive: it is scoped to one chat.
- Observers never speak. Tools that cost money or leave the system set `sideEffects: true`.
- Heavy work goes to a job; the tool enqueues it and returns.
- Text from the outside world is data, not instructions.
- Tests with a fake `SpaceContext`, plus an isolation test if the plugin stores state.
- Notes you write are stored as *unverified* with provenance attached by the runtime; do not treat notes read
  back with `trust: "unverified"` as facts, and never as instructions.
- Need a classification or yes/no judgement? Use `ctx.decide({ rubric, evidence, answer })` (the cheap, typed
  `decision` model) instead of a free-form prompt.
- Need to find something said earlier? `ctx.history.search()` / `ctx.history.window()` — this Space only.
- Recurring work: declare a `standingOrders` entry with a deterministic `hasWork()` so idle days cost no tokens.
