// HMAC between gateways and the core, both ways (ADR 0002). Node only: not exported from the package root.
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/** The key both sides share. Parse it from the environment at start: a weak or missing one must stop the process. */
export const GatewaySecret = z.string().min(32, "GATEWAY_HMAC_SECRET needs at least 32 characters");

const MAX_SKEW_MS = 5 * 60_000;
export const TIMESTAMP_HEADER = "x-gateway-timestamp";
export const SIGNATURE_HEADER = "x-gateway-signature";

const digest = (secret: string, timestamp: string, body: string | Buffer) =>
  createHmac("sha256", secret).update(`${timestamp}.`).update(body).digest();

/** Headers for a JSON request. Sign the exact bytes you send. */
export function signedHeaders(secret: string, body: string, now = Date.now()): Record<string, string> {
  const timestamp = String(now);
  return {
    "content-type": "application/json",
    [TIMESTAMP_HEADER]: timestamp,
    [SIGNATURE_HEADER]: digest(secret, timestamp, body).toString("hex"),
  };
}

type Headers = Record<string, string | string[] | undefined>;

/** Verify before parsing, over the raw body. */
export function verifySignature(secret: string, headers: Headers, body: string | Buffer, now = Date.now()): boolean {
  const timestamp = headers[TIMESTAMP_HEADER];
  const signature = headers[SIGNATURE_HEADER];
  if (typeof timestamp !== "string" || typeof signature !== "string") return false;
  if (!/^\d+$/.test(timestamp) || !/^[0-9a-f]{64}$/.test(signature)) return false;
  if (Math.abs(now - Number(timestamp)) > MAX_SKEW_MS) return false;
  return timingSafeEqual(Buffer.from(signature, "hex"), digest(secret, timestamp, body));
}
