import { expect, it } from "vitest";
import { ChannelEvent } from "../src/index.js";

const base = { v: 1, accountId: "main", channel: "sim", timestamp: "2026-12-16T10:00:00.000Z" };
const message = { ...base, type: "message", spaceRef: "familia", spaceKind: "group", sender: { ref: "ana", name: "Ana" }, messageRef: "m1", kind: "text" };

it("fills the defaults of a message", () => {
  expect(ChannelEvent.parse(message)).toMatchObject({ mentionsBot: false, quotedFromBot: false, sender: { isBot: false } });
});

it.each(["messageRef", "sender", "spaceRef", "kind"])("rejects a message without %s", (field) => {
  expect(ChannelEvent.safeParse({ ...message, [field]: undefined }).success).toBe(false);
});

it("does not ask a Space of an account status, and only takes http gateway URLs", () => {
  const status = { ...base, type: "account_status", accountStatus: "connected" };
  expect(ChannelEvent.safeParse(status).success).toBe(true);
  expect(ChannelEvent.safeParse({ ...status, gatewayUrl: "http://gateway:3000" }).success).toBe(true);
  expect(ChannelEvent.safeParse({ ...status, gatewayUrl: "file:///etc/hosts" }).success).toBe(false);
});
