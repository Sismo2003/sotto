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
    upsert(n: { kind: string; key?: string; value: unknown; text: string }): Promise<string>;
    search(q: { kind?: string; query?: string; limit?: number }): Promise<Array<{ id: string; kind: string; text: string; value: unknown }>>;
  };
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
}

export const definePlugin = (p: PluginDef): PluginDef => p;
