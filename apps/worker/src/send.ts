import { type SendCommand, SendResult } from "@sotto/contracts";
import { signedHeaders } from "@sotto/contracts/signing";

/** Hands a command to the gateway that owns the Space. Throws on network errors: retry with the same commandId. */
export async function sendCommand(gatewayUrl: string, secret: string, command: SendCommand): Promise<SendResult> {
  const body = JSON.stringify(command);
  const res = await fetch(new URL("/send", gatewayUrl), {
    method: "POST",
    headers: signedHeaders(secret, body),
    body,
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`gateway answered ${res.status}`);
  return SendResult.parse(await res.json());
}
