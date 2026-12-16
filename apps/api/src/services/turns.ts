import { type Playbook, TURNS_QUEUE, type TurnJob } from "@sotto/contracts";
import { Queue } from "bullmq";
import type { Redis } from "ioredis";

export type TurnQueue = ReturnType<typeof createTurnQueue>;

export function createTurnQueue(connection: Redis, prefix = "bull") {
  const queue = new Queue<TurnJob>(TURNS_QUEUE, { connection, prefix });

  return {
    /**
     * Debounce (ADR 0004): one delayed job per Space, pushed back by each new message until the chat goes quiet, but
     * never beyond maxWaitSeconds since the oldest waiting message. The job carries no messages: the worker reads them
     * from the database, so an extra job finds nothing to do and is harmless.
     */
    async schedule(spaceId: string, turn: Playbook["turn"], waitingSince: Date) {
      const left = turn.maxWaitSeconds * 1000 - (Date.now() - waitingSince.getTime());
      const delay = Math.round(Math.max(0, Math.min(turn.debounceSeconds * 1000, left)));
      await queue.add("turn", { spaceId }, {
        delay,
        ...(delay > 0 && { deduplication: { id: spaceId, ttl: delay, extend: true, replace: true } }),
        attempts: 5,
        backoff: { type: "exponential", delay: 2_000 },
        removeOnComplete: true,
        removeOnFail: 500,
      });
    },
    close: () => queue.close(),
  };
}
