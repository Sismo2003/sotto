// DRAFT — public plugin API (ADR 0007). Breaking changes here need a major version.
import type { z } from "zod";

export type SpaceRole = "member" | "operator" | "owner";

/** What a plugin can touch. Everything is already scoped to one Space (ADR 0006). */
export interface SpaceContext {
  spaceId: string;
  locale: string;
  timezone: string;
  settings: Record<string, unknown>; // this plugin's settings from the playbook + overrides
  requester?: { ref: string; name: string; role: SpaceRole };
  notes: {
    /**
     * Provenance (source message, sender, role) is attached by the runtime, not by the plugin. Observers can only
     * stage unverified episodic notes; promotion to curated/trusted is done by the runtime (ADR 0009).
     */
    upsert(n: { kind: string; key?: string; value: unknown; text: string }): Promise<string>;
    /** Hybrid (full-text + vector) search, this Space only. Unverified notes come back with `author` and must be shown as quoted data. */
    search(q: { kind?: string; query?: string; limit?: number }): Promise<Array<{ id: string; kind: string; text: string; value: unknown; trust: "trusted" | "unverified"; author?: string }>>;
  };
  history: {
    /** Search this Space's own messages. Returns excerpts with `messageRef`; never crosses Spaces. */
    search(q: { query: string; limit?: number; since?: Date }): Promise<Array<{ messageRef: string; sender: string; at: Date; excerpt: string }>>;
    window(messageRef: string, opts?: { before?: number; after?: number }): Promise<Array<{ messageRef: string; sender: string; at: Date; text?: string }>>;
  };
  /** Typed judgement with the `decision` model role: returns a choice, a 0–1 score or a boolean, validated. ADR 0011. */
  decide<T extends z.ZodTypeAny>(q: { rubric: string; evidence: string; answer: T }): Promise<z.infer<T>>;
  assets: {
    get(id: string): Promise<{ id: string; mime: string; read(): Promise<Buffer> }>;
    save(a: { data: Buffer; mime: string; parentId?: string; tags?: string[] }): Promise<string>;
    search(q: { query?: string; tags?: string[]; limit?: number }): Promise<Array<{ id: string; description?: string }>>;
  };
  reply(text: string, opts?: { assetIds?: string[] }): Promise<void>;
  deliver(content: { text?: string; assetIds?: string[] }): Promise<void>; // to the playbook's delivery target
  enqueue(job: string, payload: unknown, opts?: { runAt?: Date }): Promise<string>;
  log: { info(msg: string, data?: object): void; warn(msg: string, data?: object): void };
}

export interface ToolDef<I extends z.ZodTypeAny = z.ZodTypeAny> {
  name: string; // "edit_image" → exposed to the model as "social-studio.edit_image"
  description: string; // written for the model
  input: I;
  permission?: SpaceRole; // minimum role of the requester; default "member"
  sideEffects?: boolean; // costs money / leaves the system → may require confirmation
  run(input: z.infer<I>, ctx: SpaceContext): Promise<unknown>;
}

export interface TurnView {
  messages: Array<{ id: string; senderName: string; kind: string; text?: string; assetId?: string; mentionsBot: boolean }>;
  trigger: "explicit" | "observed" | "ambient" | "schedule";
}

export interface ObserverDef {
  name: string;
  /** Cheap check before any model call (e.g. "turn contains a link"). */
  when(turn: TurnView): boolean;
  /** Observers write memory; they never speak (no reply/deliver). */
  run(turn: TurnView, ctx: Omit<SpaceContext, "reply" | "deliver">): Promise<void>;
}

export interface JobDef<P extends z.ZodTypeAny = z.ZodTypeAny> {
  name: string;
  payload: P;
  queue?: "agent" | "media" | "schedule";
  run(payload: z.infer<P>, ctx: SpaceContext): Promise<unknown>;
}

export interface PluginDef {
  id: string;
  version: string;
  config?: z.ZodTypeAny; // deployment-wide config (API keys), edited in the admin, stored encrypted
  settings?: z.ZodTypeAny; // per-playbook settings
  tools?: ToolDef[];
  observers?: ObserverDef[];
  jobs?: JobDef[];
  standingOrders?: StandingOrderDef[];
}

/** A recurring job may declare a cheap, deterministic check; with no work, no model is called. ADR 0010. */
export interface StandingOrderDef {
  name: string;
  cron: string;
  hasWork(ctx: Omit<SpaceContext, "reply" | "deliver">): Promise<boolean>;
  run(ctx: SpaceContext): Promise<void>;
}

export const definePlugin = (p: PluginDef): PluginDef => p;
