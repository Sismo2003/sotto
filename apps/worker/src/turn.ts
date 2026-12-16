import { randomUUID } from "node:crypto";
import { route } from "@sotto/agent";
import { BRAND } from "@sotto/contracts";
import { type Db, forSpace, type SpaceRepo } from "@sotto/db";
import { sendCommand } from "./send.js";

/** A reply that could not be delivered in this time is dropped: answering hours late is worse than not answering. */
const REPLY_MAX_AGE_MS = 10 * 60_000;

export interface TurnDeps {
  db: Db;
  gatewaySecret: string;
}

/** One turn of one Space. The caller holds the Space's lock. */
export async function processTurn(deps: TurnDeps, spaceId: string) {
  const space = forSpace(deps.db, spaceId);
  const { status, kind, playbook } = await space.info();
  if (status !== "ACTIVE" || !playbook) return;

  await flushReplies(deps, space); // left over from an attempt that failed
  const messages = await space.pendingMessages();
  if (!messages.length) return;

  const { trigger, explicitIds, command } = route(playbook, kind, messages);
  const { maxEventsPerWindow, windowSeconds } = playbook.safety.loopProtection;
  const called = trigger === "explicit" && playbook.triggers.speakInSpace !== "never";
  const looping = called && (await space.countRepliesSince(new Date(Date.now() - windowSeconds * 1000))) >= maxEventsPerWindow;
  const request = messages.find((m) => m.id === explicitIds.at(-1));

  await space.commitTurn({
    turnId: randomUUID(),
    messageIds: messages.map((m) => m.id),
    explicitIds,
    ...(called && !looping && { reply: { text: await answer(space, command), replyToRef: request?.externalRef } }),
    ...(looping && { code: "loop_suppressed" }),
  });
  await flushReplies(deps, space);
}

/** Placeholder until packages/agent has a model: proves the bot read this chat, and only this chat. */
async function answer(space: SpaceRepo, command?: string) {
  if (command) return `El comando /${command} todavía no está disponible.`;
  const n = await space.countMessages();
  return `Te leí. Tengo ${n} ${n === 1 ? "mensaje" : "mensajes"} de este chat.`;
}

async function flushReplies({ gatewaySecret }: TurnDeps, space: SpaceRepo) {
  const replies = await space.unsentReplies();
  if (!replies.length) return;
  const { account, externalRef } = await space.info();

  for (const reply of replies) {
    if (Date.now() - reply.createdAt.getTime() > REPLY_MAX_AGE_MS) {
      await space.markFailed(reply.id, "expired");
      continue;
    }
    if (!account.gatewayUrl) throw new Error(`account ${account.id} has not reported its gateway URL`);
    const result = await sendCommand(account.gatewayUrl, gatewaySecret, {
      v: 1, commandId: reply.id, accountId: account.id, spaceRef: externalRef, kind: "text", text: reply.text, replyToRef: reply.replyToRef,
    });
    if (result.status === "sent" && result.messageRef) {
      await space.markSent(reply, result.messageRef, account.selfRef ?? "bot", BRAND.name);
    } else if (result.status === "failed" && !result.retryable) {
      await space.markFailed(reply.id, result.reason ?? "refused");
    } else {
      throw new Error(`reply not sent yet: ${result.reason ?? result.status}`); // the queue retries
    }
  }
}
