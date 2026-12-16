// The only way to read or write what belongs to a chat. Every query is bound to one spaceId (ADR 0006): callers never
// pass a Space id to a method, so they cannot ask for somebody else's data by mistake.
import { type MessageEvent, Playbook } from "@sotto/contracts";
import { parse } from "yaml";
import type { MessageKind } from "../generated/enums.js";
import type { Db } from "./client.js";

export type SpaceRepo = ReturnType<typeof forSpace>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Overrides win; objects merge, anything else (lists included) is replaced. */
function merge(base: unknown, over: unknown): unknown {
  if (!isObject(base) || !isObject(over)) return over;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = k in base ? merge(base[k], v) : v;
  return out;
}

export function forSpace(db: Db, spaceId: string) {
  const pending = { spaceId, turnId: null, fromBot: false };

  return {
    spaceId,

    async info() {
      const s = await db.space.findUniqueOrThrow({ where: { id: spaceId }, include: { account: true, playbook: true } });
      return {
        status: s.status,
        kind: s.kind,
        externalRef: s.externalRef,
        account: { id: s.account.id, gatewayUrl: s.account.gatewayUrl, selfRef: s.account.selfRef },
        playbook: s.playbook ? Playbook.parse(merge(parse(s.playbook.yaml), s.overrides)) : null,
      };
    },

    /** Idempotent: a message the channel delivers twice is stored once. */
    async addMessage(e: MessageEvent) {
      const { sender } = e;
      const person = { displayName: sender.name, isBot: sender.isBot, ...(sender.phone && { phone: sender.phone }) };
      await db.participant.upsert({
        where: { spaceId_externalRef: { spaceId, externalRef: sender.ref } },
        create: { spaceId, externalRef: sender.ref, ...person },
        update: person,
      });
      const { count } = await db.message.createMany({
        data: {
          spaceId,
          externalRef: e.messageRef,
          senderRef: sender.ref,
          senderName: sender.name,
          kind: e.kind.toUpperCase() as MessageKind,
          text: e.text,
          quotedRef: e.quotedRef,
          quotedFromBot: e.quotedFromBot,
          mentionsBot: e.mentionsBot,
          sentAt: new Date(e.timestamp),
        },
        skipDuplicates: true,
      });
      return { created: count === 1 };
    },

    /** Messages no turn has consumed yet, oldest first. */
    async pendingMessages() {
      const messages = await db.message.findMany({ where: pending, orderBy: { seq: "asc" } });
      const people = await db.participant.findMany({
        where: { spaceId, externalRef: { in: messages.map((m) => m.senderRef) } },
      });
      const byRef = new Map(people.map((p) => [p.externalRef, p]));
      return messages.map((m) => ({
        id: m.id,
        externalRef: m.externalRef,
        senderRef: m.senderRef,
        senderPhone: byRef.get(m.senderRef)?.phone ?? null,
        senderIsBot: byRef.get(m.senderRef)?.isBot ?? false,
        text: m.text,
        mentionsBot: m.mentionsBot,
        quotedFromBot: m.quotedFromBot,
      }));
    },

    async oldestPendingAt() {
      const m = await db.message.findFirst({ where: pending, orderBy: { seq: "asc" }, select: { receivedAt: true } });
      return m?.receivedAt ?? null;
    },

    countMessages: () => db.message.count({ where: { spaceId, fromBot: false } }),

    countRepliesSince: (since: Date) => db.delivery.count({ where: { sourceSpaceId: spaceId, createdAt: { gte: since } } }),

    /**
     * Closes a turn: its messages are consumed and, if the bot answers, the reply is written to the outbox in the same
     * transaction. A crash in between can neither lose the reply nor answer twice.
     */
    async commitTurn(t: { turnId: string; messageIds: string[]; explicitIds: string[]; reply?: { text: string; replyToRef?: string }; code?: string }) {
      await db.$transaction([
        db.message.updateMany({ where: { spaceId, id: { in: t.messageIds } }, data: { turnId: t.turnId } }),
        db.message.updateMany({ where: { spaceId, id: { in: t.explicitIds } }, data: { trigger: "EXPLICIT" } }),
        ...(t.reply ? [db.delivery.create({ data: { sourceSpaceId: spaceId, targetSpaceId: spaceId, content: t.reply } })] : []),
        ...(t.code ? [db.auditEvent.create({ data: { spaceId, actorKind: "system", action: "turn", status: "suppressed", code: t.code } })] : []),
      ]);
    },

    /** Replies written to the outbox and not sent yet, oldest first. The delivery id is the SendCommand's commandId. */
    async unsentReplies() {
      const rows = await db.delivery.findMany({
        where: { sourceSpaceId: spaceId, targetSpaceId: spaceId, sentAt: null, failedReason: null },
        orderBy: { createdAt: "asc" },
      });
      return rows.map((d) => ({ id: d.id, createdAt: d.createdAt, ...(d.content as { text: string; replyToRef?: string }) }));
    },

    /** Only call it with the id the channel gave the message: nothing else proves it was sent (ADR 0013). */
    async markSent(reply: { id: string; text: string; replyToRef?: string }, messageRef: string, selfRef: string, name: string) {
      const sentAt = new Date();
      await db.$transaction([
        db.delivery.update({ where: { id: reply.id, sourceSpaceId: spaceId }, data: { sentAt } }),
        db.message.createMany({
          data: {
            spaceId, externalRef: messageRef, senderRef: selfRef, senderName: name, fromBot: true,
            kind: "TEXT", text: reply.text, quotedRef: reply.replyToRef, sentAt, turnId: reply.id,
          },
          skipDuplicates: true,
        }),
        db.auditEvent.create({ data: { spaceId, actorKind: "system", action: "message.outbound", status: "ok" } }),
      ]);
    },

    async markFailed(id: string, reason: string) {
      await db.$transaction([
        db.delivery.update({ where: { id, sourceSpaceId: spaceId }, data: { failedReason: reason } }),
        db.auditEvent.create({ data: { spaceId, actorKind: "system", action: "message.outbound", status: "error", code: reason } }),
      ]);
    },

    /** Admits the chat. What was said before stays as history but is never answered late. */
    async activate(playbookId: string) {
      await db.$transaction([
        db.message.updateMany({ where: pending, data: { turnId: "before-activation" } }),
        db.space.update({ where: { id: spaceId }, data: { status: "ACTIVE", playbookId } }),
      ]);
    },

    async pause() {
      await db.space.update({ where: { id: spaceId }, data: { status: "PAUSED" } });
    },
  };
}
