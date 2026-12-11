// DRAFT — schema of playbooks/*.yaml and of Space.overrides (ADR 0007).
import { z } from "zod";
import { BRAND } from "./brand.js";

const ModelRole = z.object({
  model: z.string().default("claude-opus-5-5"),
  effort: z.enum(["low", "medium", "high", "xhigh", "max"]).default("medium"),
  maxTokens: z.number().int().positive().default(16_000),
});

export const Playbook = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  description: z.string().default(""),
  locale: z.string().default("es"),

  persona: z.object({
    name: z.string().default(BRAND.name),
    prompt: z.string(), // system prompt for ACT runs
  }),

  triggers: z.object({
    mention: z.boolean().default(true),
    wakeWords: z.array(z.string()).default([BRAND.slug]),
    commands: z.boolean().default(true),
    observed: z
      .object({
        enabled: z.boolean().default(false),
        act: z.enum(["ask", "act", "suggest-in-admin"]).default("ask"),
      })
      .default({}),
    speakInSpace: z.enum(["never", "when_called", "always"]).default("when_called"),
  }),

  turn: z
    .object({
      debounceSeconds: z.number().min(0).max(120).default(6),
      maxWaitSeconds: z.number().min(0).max(600).default(45),
      historyMessages: z.number().int().min(0).max(500).default(40),
    })
    .default({}),

  plugins: z.record(z.string(), z.record(z.string(), z.unknown())).default({}), // pluginId → settings

  delivery: z
    .object({
      default: z.enum(["same_space", "output_space", "admin_inbox"]).default("same_space"),
    })
    .default({}),

  permissions: z
    .object({
      // minimum Space role to trigger tools with side effects (render, schedule, deliver)
      sideEffects: z.enum(["member", "operator", "owner"]).default("member"),
    })
    .default({}),

  budget: z.object({ dailyUsd: z.number().positive().optional() }).default({}),

  models: z
    .object({
      router: ModelRole.default({ effort: "low", maxTokens: 1_024 }),
      observer: ModelRole.default({ effort: "low", maxTokens: 4_000 }),
      agent: ModelRole.default({}),
    })
    .default({}),
});
export type Playbook = z.infer<typeof Playbook>;
