import type { Db } from "@sotto/db";
import express, { type ErrorRequestHandler } from "express";
import type { Logger } from "pino";
import { internalRoutes } from "./routes/internal.js";
import type { TurnQueue } from "./services/turns.js";

export { createTurnQueue, type TurnQueue } from "./services/turns.js";

export interface ApiDeps {
  db: Db;
  turns: TurnQueue;
  gatewaySecret: string;
  log: Logger;
}

export function createApp(deps: ApiDeps) {
  const app = express();
  app.disable("x-powered-by");

  app.get("/api/health", (_req, res) => {
    res.json({ message: "ok", data: null, error: false });
  });
  app.use("/internal", internalRoutes(deps)); // gateways only, HMAC-signed

  app.use((_req, res) => {
    res.status(404).json({ error_message: "not_found", message: "Not found", error: true });
  });

  const onError: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) return next(err);
    const status = typeof err.status === "number" && err.status < 500 ? err.status : 500;
    if (status === 500) deps.log.error({ err }, "request failed");
    res.status(status).json({ error_message: status === 500 ? "internal" : "bad_request", message: "Request failed", error: true });
  };
  app.use(onError);
  return app;
}
