// DRAFT — schema of playbooks/*.yaml and of Space.overrides (ADR 0007).
import { z } from "zod";
import { BRAND } from "./brand.js";

const ModelRole = z.object({
  // "default" = LLM_MODEL from the environment/admin; or "<provider>:<model>", e.g. "ollama:qwen3:8b". No vendor is hard-coded.
  model: z.string().default("default"),
  effort: z.enum(["low", "medium", "high", "xhigh", "max"]).default("medium"),
  maxTokens: z.number().int().positive().default(16_000),
  /** Tried in order on retryable errors (timeout, 5xx, rate limit, connection refused, context overflow). ADR 0011. */
  fallbacks: z.array(z.string()).default([]),
});

const Role = z.enum(["member", "operator", "owner"]);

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
    /** Extra safe regexes that count as a mention (the bot's name, its number). Invalid/unsafe ones are ignored. ADR 0010. */
    mentionPatterns: z.array(z.string()).default([]),
    /** mention = only when called; always = every message becomes a request (use with care). Owner can switch with /activacion. */
    activation: z.enum(["mention", "always"]).default("mention"),
    commands: z.boolean().default(true),
    observed: z
      .object({
        enabled: z.boolean().default(false),
        act: z.enum(["ask", "act", "suggest-in-admin"]).default("ask"),
      })
      .prefault({}),
    speakInSpace: z.enum(["never", "when_called", "always"]).default("when_called"),
    /** message_tool: the model's final text is private; it only speaks by calling core.reply/deliver. final_text: classic 1:1 chat. ADR 0010. */
    visibleReplies: z.enum(["message_tool", "final_text"]).default("message_tool"),
  }),

  /** Who may trigger the bot, separate from whether the chat is admitted at all (ADR 0012). */
  access: z
    .object({
      senders: z.enum(["anyone", "allowlist"]).default("anyone"),
      allowFrom: z.array(z.string()).default([]), // participant refs or phones; only used with senders: allowlist
      unknownSender: z.enum(["ignore", "ask_owner"]).default("ignore"),
      /** Messages from non-authorized senders: keep them as context (never acted on) or drop them. */
      ignoredMessages: z.enum(["store", "drop"]).default("store"),
    })
    .prefault({}),

  turn: z
    .object({
      debounceSeconds: z.number().min(0).max(120).default(6),
      maxWaitSeconds: z.number().min(0).max(600).default(45),
      historyMessages: z.number().int().min(0).max(500).default(40),
      /** What to do with messages that arrive while a run is active. ADR 0010. */
      queueMode: z.enum(["collect", "steer", "followup", "interrupt"]).default("collect"),
      queueCap: z.number().int().min(1).max(200).default(20),
      queueDrop: z.enum(["summarize", "oldest", "newest"]).default("summarize"),
      /** Non-triggering messages injected as context when a run starts. */
      pendingContextMessages: z.number().int().min(0).max(200).default(50),
    })
    .prefault({}),

  memory: z
    .object({
      /** Minimum Space role whose message (or confirmation) can promote a note to curated/trusted. ADR 0009. */
      minRoleToPromote: Role.default("operator"),
      consolidation: z.object({ enabled: z.boolean().default(true), cron: z.string().default("0 4 * * *") }).prefault({}),
      /** Days to keep episodic notes/messages; null = keep until forgotten. */
      retentionDays: z.number().int().positive().nullable().default(null),
      embeddings: z.boolean().default(true), // false → full-text recall only
    })
    .prefault({}),

  safety: z
    .object({
      loopProtection: z
        .object({
          maxEventsPerWindow: z.number().int().positive().default(20),
          windowSeconds: z.number().int().positive().default(60),
          cooldownSeconds: z.number().int().positive().default(60),
        })
        .prefault({}),
    })
    .prefault({}),

  audit: z.object({ messages: z.boolean().default(false) }).prefault({}), // metadata-only ledger; never content. ADR 0011

  plugins: z.record(z.string(), z.record(z.string(), z.unknown())).prefault({}), // pluginId → settings

  delivery: z
    .object({
      default: z.enum(["same_space", "output_space", "admin_inbox"]).default("same_space"),
    })
    .prefault({}),

  permissions: z
    .object({
      // minimum Space role to trigger tools with side effects (render, schedule, deliver)
      sideEffects: z.enum(["member", "operator", "owner"]).default("member"),
    })
    .prefault({}),

  budget: z.object({ dailyUsd: z.number().positive().optional() }).prefault({}),

  models: z
    .object({
      router: ModelRole.prefault({ effort: "low", maxTokens: 1_024 }),
      observer: ModelRole.prefault({ effort: "low", maxTokens: 4_000 }),
      /** Typed answers only (choice | score | boolean). The role small/local models handle best. ADR 0011. */
      decision: ModelRole.prefault({ effort: "low", maxTokens: 512 }),
      agent: ModelRole.prefault({}),
      compaction: z
        .object({
          model: z.string().default("default"),
          triggerRatio: z.number().min(0.3).max(0.95).default(0.8),
          keepRecentTokens: z.number().int().positive().default(8_000),
        })
        .prefault({}),
    })
    .prefault({}),
});
export type Playbook = z.infer<typeof Playbook>;
