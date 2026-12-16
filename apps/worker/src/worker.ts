import { TURNS_QUEUE, TurnJob } from "@sotto/contracts";
import { DelayedError, Queue, Worker } from "bullmq";
import type { Redis } from "ioredis";
import type { Logger } from "pino";
import { withLock } from "./lock.js";
import { processTurn, type TurnDeps } from "./turn.js";

const LOCK_TTL_MS = 30_000;
const BUSY_RETRY_MS = 500;

export interface WorkerDeps extends TurnDeps {
  redis: Redis;
  log: Logger;
  /** Simultaneous turns across every worker replica. */
  maxConcurrentRuns: number;
  prefix?: string;
}

export async function startTurnWorker({ redis, log, maxConcurrentRuns, prefix = "bull", ...deps }: WorkerDeps) {
  const queue = new Queue(TURNS_QUEUE, { connection: redis, prefix });
  await queue.setGlobalConcurrency(maxConcurrentRuns);

  const worker = new Worker(
    TURNS_QUEUE,
    async (job, token) => {
      const { spaceId } = TurnJob.parse(job.data);
      const ran = await withLock(redis, `${prefix}:space-lock:${spaceId}`, LOCK_TTL_MS, () => processTurn(deps, spaceId));
      if (ran) return;
      // Another turn of this Space is running. Come back later and take everything that arrived meanwhile ("collect").
      await job.moveToDelayed(Date.now() + BUSY_RETRY_MS, token);
      throw new DelayedError();
    },
    { connection: redis, prefix, concurrency: maxConcurrentRuns },
  );
  worker.on("failed", (job, err) => log.warn({ spaceId: job?.data.spaceId, attempt: job?.attemptsMade, reason: err.message }, "turn failed"));
  worker.on("error", (err) => log.error({ reason: err.message }, "worker error"));

  return {
    async close() {
      await worker.close();
      await queue.close();
    },
  };
}
