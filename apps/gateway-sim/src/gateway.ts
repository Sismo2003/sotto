// A gateway with no channel behind it (ADR 0002): invented chats in, replies to a callback. For development and tests.
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { BRAND, type ChannelEvent, type MessageEvent, SendCommand, type SendResult } from "@sotto/contracts";
import { signedHeaders, verifySignature } from "@sotto/contracts/signing";

const MAX_BODY_BYTES = 1024 * 1024;

export interface SimOptions {
  coreUrl: string;
  secret: string;
  port?: number;
  accountId?: string;
  onSend?: (command: SendCommand) => void;
}

export interface SimMessage {
  chat: string;
  from: string;
  text: string;
  direct?: boolean;
  quotedRef?: string;
  /** Repeat a value to simulate a message delivered twice. */
  messageRef?: string;
}

const refOf = (name: string) => `${name.trim().toLowerCase().replace(/\s+/g, "-")}@sim`;
const spaceRefOf = (m: Pick<SimMessage, "chat" | "from" | "direct">) => refOf(m.direct ? `dm ${m.from}` : m.chat);
const mention = new RegExp(`@${BRAND.slug}(?![\\p{L}\\p{N}_])`, "iu");

export async function startSimGateway({ coreUrl, secret, port = 0, accountId = "sim", onSend }: SimOptions) {
  const results = new Map<string, SendResult>(); // idempotency by commandId
  const ownRefs = new Map<string, string>(); // the bot's messages → the chat they went to

  const server = createServer(async (req, res) => {
    const reply = (status: number, body: unknown) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    try {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) return reply(413, { error: true });
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      if (req.method !== "POST" || req.url !== "/send") return reply(404, { error: true });
      if (!verifySignature(secret, req.headers, body)) return reply(401, { error: true });
      const command = SendCommand.parse(JSON.parse(body.toString("utf8")));

      let result = results.get(command.commandId);
      if (!result) {
        result = { v: 1, commandId: command.commandId, status: "sent", messageRef: `sim-${randomUUID()}`, retryable: false };
        results.set(command.commandId, result);
        if (result.messageRef) ownRefs.set(result.messageRef, command.spaceRef);
        onSend?.(command);
      }
      reply(200, result);
    } catch {
      reply(400, { error: true });
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  async function emit(event: ChannelEvent): Promise<string> {
    const body = JSON.stringify(event);
    const res = await fetch(new URL("/internal/events", coreUrl), { method: "POST", headers: signedHeaders(secret, body), body });
    if (!res.ok) throw new Error(`the api answered ${res.status}: ${await res.text()}`);
    return ((await res.json()) as { data: { outcome: string } }).data.outcome;
  }

  const base = () => ({ v: 1 as const, accountId, channel: "sim", timestamp: new Date().toISOString() });

  return {
    url,
    /** Tells the core this account exists and where to send replies. */
    connect: () =>
      emit({
        ...base(), type: "account_status", accountStatus: "connected", gatewayUrl: url, selfRef: refOf(`${accountId}-${BRAND.slug}`),
        capabilities: { groups: true, media: [], mentions: true, reactions: false, typingIndicator: false, edits: false, maxTextLength: 4_000 },
      }),
    say(m: SimMessage) {
      const event: MessageEvent = {
        ...base(), type: "message", kind: "text", text: m.text,
        spaceRef: spaceRefOf(m), spaceKind: m.direct ? "direct" : "group", spaceTitle: m.direct ? m.from : m.chat,
        sender: { ref: refOf(m.from), name: m.from, isBot: false },
        messageRef: m.messageRef ?? `sim-${randomUUID()}`,
        quotedRef: m.quotedRef, quotedFromBot: m.quotedRef !== undefined && ownRefs.has(m.quotedRef),
        mentions: [], mentionsBot: mention.test(m.text),
      };
      return emit(event);
    },
    /** The bot's last message in that chat, to quote it. */
    lastReplyRef: (m: Pick<SimMessage, "chat" | "from" | "direct">) => [...ownRefs].findLast(([, space]) => space === spaceRefOf(m))?.[0],
    close: () => new Promise<void>((resolve) => { server.close(() => resolve()); server.closeAllConnections(); }),
  };
}
