import { GatewaySecret } from "@sotto/contracts/signing";
import { createDb } from "@sotto/db";
import { Redis } from "ioredis";
import { pino } from "pino";
import { z } from "zod";
import { startTurnWorker } from "./worker.js";

const config = z
  .object({
    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1),
    WORKER_MAX_CONCURRENT_RUNS: z.coerce.number().int().positive().default(4),
  })
  .parse(process.env);
const gatewaySecret = GatewaySecret.parse(process.env.GATEWAY_HMAC_SECRET);

const log = pino({ name: "worker" });
const db = createDb(config.DATABASE_URL);
const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null }); // BullMQ workers require null
redis.on("error", (err) => log.error({ code: (err as NodeJS.ErrnoException).code }, "redis error"));

const worker = await startTurnWorker({ db, redis, log, gatewaySecret, maxConcurrentRuns: config.WORKER_MAX_CONCURRENT_RUNS });
log.info("worker ready");

const stop = async () => {
  await worker.close(); // waits for running turns
  redis.disconnect();
  await db.$disconnect();
  process.exit(0);
};
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
