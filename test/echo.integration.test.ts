// Phase 1 end to end: simulated gateway → api → Postgres and Redis → worker → gateway.
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp, createTurnQueue } from "@sotto/api";
import type { SendCommand } from "@sotto/contracts";
import { signedHeaders } from "@sotto/contracts/signing";
import { createDb, forSpace, listSpaces, savePlaybook } from "@sotto/db";
import { startSimGateway } from "@sotto/gateway-sim";
import { startTurnWorker } from "@sotto/worker";
import { Redis } from "ioredis";
import { pino } from "pino";
import { afterAll, beforeAll, beforeEach, expect, inject, it, vi } from "vitest";

const key = randomUUID() + randomUUID();
const prefix = `test-${randomUUID()}`;
const log = pino({ level: "silent" });
const db = createDb(inject("databaseUrl"));
const redis = new Redis(inject("redisUrl"), { maxRetriesPerRequest: null });
const turns = createTurnQueue(redis, prefix);
const workers: Array<Awaited<ReturnType<typeof startTurnWorker>>> = [];

let server: Server;
let coreUrl: string;
let sim: Awaited<ReturnType<typeof startSimGateway>>;
let sent: SendCommand[];

const startWorker = async () => workers.push(await startTurnWorker({ db, redis, log, gatewaySecret: key, maxConcurrentRuns: 4, prefix }));
const textsTo = (spaceRef: string) => sent.filter((c) => c.spaceRef === spaceRef).map((c) => c.text);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Longer than the test playbook's quiet window, so a reply that should not exist has time to show up. */
const settle = () => sleep(1_200);

const findSpace = async (accountId: string, title: string) => {
  const found = (await listSpaces(db)).find((s) => s.accountId === accountId && s.title === title);
  if (!found) throw new Error(`no space ${title}`);
  return forSpace(db, found.id);
};

async function admit(chat: string, turn = "{ debounceSeconds: 0.3, maxWaitSeconds: 5 }") {
  await sim.say({ chat, from: "Ana", text: "primer mensaje" });
  const slug = `t-${randomUUID()}`;
  const { id } = await savePlaybook(db, `slug: ${slug}\nname: T\npersona: { prompt: p }\ntriggers: {}\nturn: ${turn}\n`);
  const space = await findSpace(account, chat);
  await space.activate(id);
  return space;
}

let account: string;
beforeAll(async () => {
  server = createApp({ db, turns, gatewaySecret: key, log }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  coreUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await startWorker();
  await startWorker(); // two replicas: the per-Space lock has to hold across them
});
beforeEach(async () => {
  await sim?.close();
  sent = [];
  account = `acc-${randomUUID()}`;
  sim = await startSimGateway({ coreUrl, secret: key, accountId: account, onSend: (c) => sent.push(c) });
  await sim.connect();
});
afterAll(async () => {
  await Promise.all(workers.map((w) => w.close()));
  await turns.close();
  await sim.close();
  server.close();
  const keys = await redis.keys(`${prefix}:*`);
  if (keys.length) await redis.del(...keys);
  redis.disconnect();
  await db.$disconnect();
});

it("stays quiet in a chat nobody approved, and never answers it late", async () => {
  expect(await sim.say({ chat: "Nuevo", from: "Ana", text: "@sotto hola" })).toBe("stored");
  await settle();
  await admit("Nuevo");
  await settle();
  expect(sent).toEqual([]);
});

it("listens in silence, answers when mentioned, and each chat only counts its own messages", async () => {
  await admit("Familia");
  await admit("Cliente");
  await sim.say({ chat: "Familia", from: "Ana", text: "¿vamos a la playa?" });
  await sim.say({ chat: "Familia", from: "Luis", text: "sí" });
  await settle();
  expect(sent).toEqual([]);

  await Promise.all([sim.say({ chat: "Familia", from: "Ana", text: "@sotto ¿estás?" }), sim.say({ chat: "Cliente", from: "Eva", text: "@sotto hola" })]);
  await vi.waitFor(() => expect(sent).toHaveLength(2), 8_000);
  expect(textsTo("familia@sim")).toEqual(["Te leí. Tengo 4 mensajes de este chat."]);
  expect(textsTo("cliente@sim")).toEqual(["Te leí. Tengo 2 mensajes de este chat."]);

  // Replying to the bot counts as calling it.
  await sim.say({ chat: "Familia", from: "Luis", text: "gracias", quotedRef: sim.lastReplyRef({ chat: "Familia", from: "Luis" }) });
  await vi.waitFor(() => expect(textsTo("familia@sim")).toHaveLength(2), 8_000);
});

it("answers a burst once, after it ends", async () => {
  const space = await admit("Ráfaga");
  for (let i = 0; i < 8; i++) {
    await sim.say({ chat: "Ráfaga", from: "Ana", text: i === 2 ? "@sotto mira esto" : `foto ${i}` });
    await sleep(100); // the whole burst lasts longer than the quiet window
  }
  expect(sent).toEqual([]);
  await vi.waitFor(() => expect(sent).toHaveLength(1), 8_000);
  await settle();
  expect(textsTo("ráfaga@sim")).toEqual(["Te leí. Tengo 9 mensajes de este chat."]);
  expect(await space.pendingMessages()).toEqual([]);
});

it("does not wait forever in a chat that never goes quiet", async () => {
  await admit("Ruidoso", "{ debounceSeconds: 1, maxWaitSeconds: 2 }");
  const start = Date.now();
  while (!sent.length && Date.now() - start < 6_000) {
    await sim.say({ chat: "Ruidoso", from: "Ana", text: "@sotto sigo" });
    await sleep(200);
  }
  expect(sent.length).toBeGreaterThan(0);
  expect(Date.now() - start).toBeLessThan(4_000);
});

it("stores and answers once a message delivered twice", async () => {
  const space = await admit("Doble");
  const m = { chat: "Doble", from: "Ana", text: "@sotto hola", messageRef: randomUUID() };
  const outcomes = await Promise.all([sim.say(m), sim.say(m)]);
  expect(outcomes.sort()).toEqual(["duplicate", "queued"]);
  await vi.waitFor(() => expect(sent).toHaveLength(1), 8_000);
  expect(await sim.say(m)).toBe("duplicate");
  await settle();
  expect(sent).toHaveLength(1);
  expect(await space.countMessages()).toBe(2);
});

it("never runs two turns of a chat at once", async () => {
  const space = await admit("Simultáneo", "{ debounceSeconds: 0, maxWaitSeconds: 0 }");
  await Promise.all(Array.from({ length: 15 }, (_, i) => sim.say({ chat: "Simultáneo", from: "Ana", text: `@sotto ${i}` })));
  await vi.waitFor(async () => expect(await space.pendingMessages()).toEqual([]), 8_000);
  await settle();
  const answered = sent.map((c) => c.replyToRef);
  expect(answered.length).toBeGreaterThan(0);
  expect(new Set(answered).size).toBe(answered.length); // two turns at once would answer the same message
});

it("delivers the reply, once, when the gateway comes back", async () => {
  await admit("Caída");
  const port = Number(new URL(sim.url).port);
  await sim.close();
  // The gateway can still report, but not receive: its server is down.
  await sim.say({ chat: "Caída", from: "Ana", text: "@sotto ¿sigues?" });
  await sleep(1_000);
  expect(sent).toEqual([]);
  sim = await startSimGateway({ coreUrl, secret: key, accountId: account, port, onSend: (c) => sent.push(c) });
  await vi.waitFor(() => expect(sent).toHaveLength(1), 12_000);
  await settle();
  expect(textsTo("caída@sim")).toEqual(["Te leí. Tengo 2 mensajes de este chat."]);
});

it("stops answering when a conversation looks like a loop", async () => {
  const space = await admit("Bucle", "{ debounceSeconds: 0, maxWaitSeconds: 0 }\nsafety: { loopProtection: { maxEventsPerWindow: 2 } }");
  for (let i = 0; i < 4; i++) {
    await sim.say({ chat: "Bucle", from: "Ana", text: "@sotto otra" });
    await vi.waitFor(async () => expect(await space.pendingMessages()).toEqual([]), 8_000);
  }
  await settle();
  expect(sent).toHaveLength(2);
});

it("rejects unsigned, badly signed and invalid events", async () => {
  const post = (body: string, headers: Record<string, string>) => fetch(`${coreUrl}/internal/events`, { method: "POST", body, headers });
  expect((await post("{}", { "content-type": "application/json" })).status).toBe(401);
  expect((await post("{}", signedHeaders("x".repeat(32), "{}"))).status).toBe(401);
  expect((await post("{}", signedHeaders(key, "{}"))).status).toBe(400);
  expect((await post("no json", signedHeaders(key, "no json"))).status).toBe(400);
});

it("ships playbooks that match the schema", async () => {
  const dir = new URL("../playbooks/", import.meta.url);
  const files = (await readdir(dir)).filter((f) => f.endsWith(".yaml"));
  expect(files.length).toBeGreaterThan(0);
  for (const f of files) await expect(savePlaybook(db, await readFile(new URL(f, dir), "utf8")), f).resolves.toMatchObject({ slug: f.replace(".yaml", "") });
});
