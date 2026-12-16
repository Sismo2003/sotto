import { Playbook } from "@sotto/contracts";
import { describe, expect, it } from "vitest";
import { type RoutableMessage, route, safePattern } from "../src/route.js";

const playbook = (over: Record<string, unknown> = {}, access = {}) =>
  Playbook.parse({ slug: "t", name: "T", persona: { prompt: "p" }, triggers: over, access });
const msg = (over: Partial<RoutableMessage> = {}): RoutableMessage => ({
  id: "1", senderRef: "ana", senderPhone: null, senderIsBot: false, text: "hola a todos", mentionsBot: false, quotedFromBot: false, ...over,
});
const triggerOf = (m: Partial<RoutableMessage>, p = playbook(), kind: "GROUP" | "DIRECT" = "GROUP") => route(p, kind, [msg(m)]).trigger;

describe("route", () => {
  it.each([
    ["plain talk", {}, "ambient"],
    ["a mention", { mentionsBot: true }, "explicit"],
    ["a reply to the bot", { quotedFromBot: true }, "explicit"],
    ["the wake word", { text: "oye ¡Sotto! ¿vienes?" }, "explicit"],
    ["the wake word inside another word", { text: "habló sottovoce" }, "ambient"],
    ["a known command", { text: "/ayuda" }, "explicit"],
    ["an unknown command", { text: "/encogerse" }, "ambient"],
    ["a path that starts like a command", { text: "/ayuda/archivo" }, "ambient"],
    ["a photo without text", { text: null }, "ambient"],
    ["another bot that mentions it", { mentionsBot: true, senderIsBot: true }, "ambient"],
  ] as const)("%s → %s", (_name, m, expected) => {
    expect(triggerOf(m)).toBe(expected);
  });

  it("treats a direct chat and activation: always as calls", () => {
    expect(triggerOf({}, playbook(), "DIRECT")).toBe("explicit");
    expect(triggerOf({}, playbook({ activation: "always" }))).toBe("explicit");
  });

  it("respects the switches and the allowlist", () => {
    expect(triggerOf({ mentionsBot: true }, playbook({ mention: false }))).toBe("ambient");
    expect(triggerOf({ text: "/ayuda" }, playbook({ commands: false }))).toBe("ambient");
    const only = playbook({}, { senders: "allowlist", allowFrom: ["luis"] });
    expect(triggerOf({ mentionsBot: true }, only)).toBe("ambient");
    expect(triggerOf({ mentionsBot: true, senderRef: "luis" }, only)).toBe("explicit");
  });

  it("answers the last call of a burst", () => {
    const burst = [msg({ id: "1", text: "/ayuda" }), msg({ id: "2" }), msg({ id: "3", mentionsBot: true }), msg({ id: "4" })];
    expect(route(playbook(), "GROUP", burst)).toEqual({ trigger: "explicit", explicitIds: ["1", "3"] });
  });

  it("uses safe mention patterns and ignores the rest", () => {
    expect(triggerOf({ text: "bot, ayuda" }, playbook({ mentionPatterns: ["^bot\\b"] }))).toBe("explicit");
    for (const bad of ["(a+)+$", "(", "a*a*b", "(a)\\1", "(?=a)"]) expect(safePattern(bad)).toBeNull();
  });
});
