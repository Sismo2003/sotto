import type { ChannelEvent } from "@sotto/contracts";
import { forSpace, recordAccountStatus, resolveSpace } from "@sotto/db";
import type { ApiDeps } from "../app.js";

/** Stores what a gateway reports and wakes the worker if needed. Fast; no AI here. Safe to call twice per event. */
export async function ingest({ db, turns, log }: ApiDeps, event: ChannelEvent) {
  if (event.type === "account_status") {
    await recordAccountStatus(db, event);
    return "recorded";
  }
  if (event.type !== "message") {
    log.info({ type: event.type }, "event type not handled yet");
    return "ignored";
  }

  const found = await resolveSpace(db, event);
  const space = forSpace(db, found.id);
  const { created } = await space.addMessage(event);
  if (found.status !== "ACTIVE") return created ? "stored" : "duplicate";

  // Also on a duplicate: the first attempt may have stored the message and died before queueing its turn.
  const waitingSince = await space.oldestPendingAt();
  const playbook = waitingSince && (await space.info()).playbook;
  if (playbook) await turns.schedule(space.spaceId, playbook.turn, waitingSince);
  return created ? "queued" : "duplicate";
}
