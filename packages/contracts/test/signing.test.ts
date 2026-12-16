import { expect, it } from "vitest";
import { SIGNATURE_HEADER, signedHeaders, TIMESTAMP_HEADER, verifySignature } from "../src/signing.js";

const KEY = "k".repeat(32);
const body = '{"hola":"ñ"}';
const now = 1_800_000_000_000;

it("accepts what it signed, as text or bytes", () => {
  const headers = signedHeaders(KEY, body, now);
  expect(verifySignature(KEY, headers, body, now)).toBe(true);
  expect(verifySignature(KEY, headers, Buffer.from(body), now + 60_000)).toBe(true);
});

it("rejects another body, key or timestamp, and missing or malformed headers", () => {
  const headers = signedHeaders(KEY, body, now);
  expect(verifySignature(KEY, headers, `${body} `, now)).toBe(false);
  expect(verifySignature("x".repeat(32), headers, body, now)).toBe(false);
  expect(verifySignature(KEY, { ...headers, [TIMESTAMP_HEADER]: String(now + 1) }, body, now)).toBe(false);
  expect(verifySignature(KEY, {}, body, now)).toBe(false);
  expect(verifySignature(KEY, { ...headers, [SIGNATURE_HEADER]: "abc" }, body, now)).toBe(false);
});

it("rejects a request older or newer than five minutes", () => {
  const headers = signedHeaders(KEY, body, now);
  expect(verifySignature(KEY, headers, body, now + 301_000)).toBe(false);
  expect(verifySignature(KEY, headers, body, now - 301_000)).toBe(false);
});
