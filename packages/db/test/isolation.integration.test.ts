// ADR 0006: what belongs to one chat can neither be read nor changed from another one.
import type { MessageEvent } from "@sotto/contracts";
import { afterAll, expect, inject, it } from "vitest";
import { createDb, forSpace, resolveSpace, savePlaybook, type SpaceRepo } from "../src/index.js";

const db = createDb(inject("databaseUrl"));
afterAll(() => db.$disconnect());

// Same sender and same message id in both chats on purpose: ids of a channel may repeat between Spaces.
const event = (spaceRef: string, text: string): MessageEvent => ({
  v: 1, type: "message", accountId: "iso", channel: "sim", timestamp: new Date().toISOString(), spaceRef, spaceKind: "group", spaceTitle: spaceRef,
  sender: { ref: "ana", name: `Ana en ${spaceRef}`, isBot: false }, messageRef: "m1", kind: "text", text, quotedFromBot: false, mentions: [], mentionsBot: false,
});

async function seed(ref: string, text: string) {
  const e = event(ref, text);
  const space = forSpace(db, (await resolveSpace(db, e)).id);
  await space.addMessage(e);
  await space.commitTurn({ turnId: "t0", messageIds: [], explicitIds: [], reply: { text: `respuesta: ${text}` } });
  return space;
}

const everythingOf = async (s: SpaceRepo) => ({
  space: await db.space.findUnique({ where: { id: s.spaceId } }),
  messages: await db.message.findMany({ where: { spaceId: s.spaceId }, orderBy: { seq: "asc" } }),
  people: await db.participant.findMany({ where: { spaceId: s.spaceId } }),
  deliveries: await db.delivery.findMany({ where: { sourceSpaceId: s.spaceId } }),
  audit: await db.auditEvent.findMany({ where: { spaceId: s.spaceId } }),
});

it("never crosses Spaces", async () => {
  const client = await seed("cliente", "el precio secreto");
  const family = await seed("familia", "vamos a la playa");
  const before = await everythingOf(client);
  const [secret] = await client.pendingMessages();
  const [clientReply] = await client.unsentReplies();
  if (!secret || !clientReply) throw new Error("seed failed");

  // Every read of one chat, searched for anything of the other.
  const read = JSON.stringify([await family.info(), await family.pendingMessages(), await family.unsentReplies()]);
  expect(read).toContain("playa");
  expect(read).not.toMatch(/secreto|cliente/);
  expect(await family.countMessages()).toBe(1);
  expect(await family.countRepliesSince(new Date(0))).toBe(1);

  // Every write of one chat, even when handed ids of the other.
  await family.commitTurn({ turnId: "x", messageIds: [secret.id], explicitIds: [secret.id], code: "loop_suppressed" });
  await expect(family.markSent(clientReply, "ref", "bot", "Bot")).rejects.toThrow();
  await expect(family.markFailed(clientReply.id, "x")).rejects.toThrow();
  const { id } = await savePlaybook(db, "slug: iso\nname: Iso\npersona: { prompt: p }\ntriggers: {}\n");
  await family.activate(id);
  await family.pause();

  expect(await everythingOf(client)).toEqual(before);
});

it("keeps the full-text column in sync with the note", async () => {
  const space = await seed("notas", "x");
  await db.note.create({ data: { spaceId: space.spaceId, kind: "t", value: {}, text: "Museo Nacional", source: "admin" } });
  const found = await db.$queryRaw<unknown[]>`SELECT id FROM "Note" WHERE "spaceId" = ${space.spaceId} AND search @@ plainto_tsquery('simple', 'museo')`;
  expect(found).toHaveLength(1);
});
