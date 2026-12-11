// DRAFT — the only contract shared by gateways and the core (ADR 0002).
// Any gateway (whatsapp-web.js today; Baileys, Cloud API, Telegram later) must emit/accept exactly this.
import { z } from "zod";

export const MediaRef = z.object({
  storageKey: z.string(), // spaces/<spaceRef-hash>/inbox/<id>.<ext>; the api re-keys it to the Space
  mime: z.string(),
  bytes: z.number().int().nonnegative(),
  filename: z.string().optional(),
});

export const ChannelEvent = z.object({
  v: z.literal(1),
  type: z.enum(["message", "message_edited", "message_revoked", "reaction", "participants_changed", "bot_added", "bot_removed", "account_status"]),
  accountId: z.string(),
  channel: z.literal("whatsapp"),
  spaceRef: z.string(), // …@g.us or …@c.us
  spaceKind: z.enum(["group", "direct"]),
  spaceTitle: z.string().optional(),
  sender: z.object({ ref: z.string(), name: z.string() }).optional(),
  messageRef: z.string().optional(),
  timestamp: z.string().datetime(),
  kind: z.enum(["text", "image", "video", "audio", "document", "location", "reaction", "system"]).optional(),
  text: z.string().optional(),
  media: MediaRef.optional(),
  location: z.object({ lat: z.number(), lng: z.number(), label: z.string().optional() }).optional(),
  quotedRef: z.string().optional(),
  quotedFromBot: z.boolean().default(false),
  mentions: z.array(z.string()).default([]),
  mentionsBot: z.boolean().default(false),
  accountStatus: z.enum(["pairing", "connected", "disconnected"]).optional(),
  qr: z.string().optional(), // only with type=account_status while pairing
});
export type ChannelEvent = z.infer<typeof ChannelEvent>;

export const SendCommand = z.object({
  v: z.literal(1),
  commandId: z.string(), // idempotency key
  accountId: z.string(),
  spaceRef: z.string(),
  kind: z.enum(["text", "media", "reaction"]),
  text: z.string().max(65_000).optional(),
  media: z.array(MediaRef).max(10).optional(),
  replyToRef: z.string().optional(),
  reaction: z.string().optional(),
});
export type SendCommand = z.infer<typeof SendCommand>;
