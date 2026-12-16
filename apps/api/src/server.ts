import { createDb } from "@sotto/db";
import { Redis } from "ioredis";
import { pino } from "pino";
import { createApp, createTurnQueue } from "./app.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const log = pino({ name: "api" });
const db = createDb(config.DATABASE_URL);
const redis = new Redis(config.REDIS_URL);
redis.on("error", (err) => log.error({ code: (err as NodeJS.ErrnoException).code }, "redis error"));
const turns = createTurnQueue(redis);

const server = createApp({ db, turns, gatewaySecret: config.gatewaySecret, log }).listen(config.API_PORT, config.API_HOST, (err) => {
  if (err) throw err;
  log.info({ port: config.API_PORT }, "api listening");
});

const stop = () => {
  server.close(async () => {
    await turns.close();
    redis.disconnect();
    await db.$disconnect();
    process.exit(0);
  });
};
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
