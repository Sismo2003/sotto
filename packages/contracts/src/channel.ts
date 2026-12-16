// The only contract shared by gateways and the core (ADR 0002).
// Any gateway (whatsapp-web.js today; Baileys, Cloud API, Telegram later) must emit/accept exactly this.
import { z } from "zod";

export const MediaRef = z.object({
  storageKey: z.string(), // spaces/<spaceRef-hash>/inbox/<id>.<ext>; the api re-keys it to the Space
  mime: z.string(),
  bytes: z.number().int().nonnegative(),
  filename: z.string().optional(),
});

/** What a gateway can do. The core adapts to it instead of assuming WhatsApp. Sent by the gateway on start. */
export const ChannelCapabilities = z.object({
  groups: z.boolean().default(true),
  media: z.array(z.enum(["image", "video", "audio", "document"])).default([]),
  mentions: z.boolean().default(false),
  reactions: z.boolean().default(false),
  typingIndicator: z.boolean().default(false),
  edits: z.boolean().default(false),
  maxTextLength: z.number().int().positive().default(4_000),
});
export type ChannelCapabilities = z.infer<typeof ChannelCapabilities>;

/** Channel id: "whatsapp", "telegram", ... Any string a gateway declares; gateways of different channels coexist. */
export const ChannelId = z.string().regex(/^[a-z0-9-]+$/);

const envelope = {
  v: z.literal(1),
  accountId: z.string().min(1),
  channel: ChannelId,
  timestamp: z.iso.datetime(),
};

const inSpace = {
  ...envelope,
  spaceRef: z.string().min(1), // opaque chat id in that channel (WhatsApp: …@g.us / …@c.us). Unique per (accountId, spaceRef).
  spaceKind: z.enum(["group", "direct"]),
  spaceTitle: z.string().optional(),
};

const Sender = z.object({ ref: z.string().min(1), name: z.string(), phone: z.string().optional(), isBot: z.boolean().default(false) });

export const MessageEvent = z.object({
  ...inSpace,
  type: z.literal("message"),
  sender: Sender,
  messageRef: z.string().min(1), // mandatory: it is how a message delivered twice is recognised
  kind: z.enum(["text", "image", "video", "audio", "document", "location", "system"]),
  text: z.string().optional(),
  media: MediaRef.optional(),
  location: z.object({ lat: z.number(), lng: z.number(), label: z.string().optional() }).optional(),
  quotedRef: z.string().optional(),
  quotedFromBot: z.boolean().default(false),
  mentions: z.array(z.string()).default([]),
  mentionsBot: z.boolean().default(false),
});
export type MessageEvent = z.infer<typeof MessageEvent>;

/** Account state machine (ADR 0013). `logged_out` and `restricted` need a human. Belongs to no Space. */
export const AccountStatusEvent = z.object({
  ...envelope,
  type: z.literal("account_status"),
  accountStatus: z.enum(["pairing", "connected", "reconnecting", "logged_out", "restricted", "paused", "disconnected"]),
  statusReason: z.string().optional(), // normalised reason code, e.g. "logged_out", "forbidden", "client_stale", "reconnect_storm"
  qr: z.string().optional(), // only while pairing
  pairingCode: z.string().optional(), // alternative to the QR (WhatsApp: link by phone number)
  selfRef: z.string().optional(), // the bot's own id on the channel
  gatewayUrl: z.url({ protocol: /^https?$/ }).optional(), // where this gateway takes SendCommands, on the internal network
  capabilities: ChannelCapabilities.optional(),
});
export type AccountStatusEvent = z.infer<typeof AccountStatusEvent>;

/** Everything else that happens in a chat. */
export const SpaceChangeEvent = z.object({
  ...inSpace,
  type: z.enum(["message_edited", "message_revoked", "reaction", "participants_changed", "bot_added", "bot_removed"]),
  sender: Sender.optional(),
  messageRef: z.string().optional(),
  text: z.string().optional(),
});

export const ChannelEvent = z.discriminatedUnion("type", [MessageEvent, AccountStatusEvent, SpaceChangeEvent]);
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

/** What a gateway answers to a SendCommand. Only a provider message id counts as sent (ADR 0013). */
export const SendResult = z.object({
  v: z.literal(1),
  commandId: z.string(),
  status: z.enum(["sent", "queued", "failed"]),
  messageRef: z.string().optional(), // provider message id, present when status = sent
  retryable: z.boolean().default(false),
  reason: z.string().optional(), // e.g. "rate_limited", "no_connection", "never_message_first", "restricted"
});
export type SendResult = z.infer<typeof SendResult>;
