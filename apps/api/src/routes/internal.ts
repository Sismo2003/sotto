import { ChannelEvent } from "@sotto/contracts";
import express, { Router } from "express";
import type { ApiDeps } from "../app.js";
import { verifyGateway } from "../middlewares/verify-gateway.js";
import { ingest } from "../services/ingest.js";

const parseJson = (body: Buffer): unknown => {
  try {
    return JSON.parse(body.toString("utf8"));
  } catch {
    return undefined;
  }
};

export function internalRoutes(deps: ApiDeps) {
  const router = Router();
  router.use(express.raw({ type: "application/json", limit: "1mb" }), verifyGateway(deps.gatewaySecret));

  router.post("/events", async (req, res) => {
    const event = ChannelEvent.safeParse(parseJson(req.body));
    if (!event.success) {
      // Paths only: the issues could quote what people wrote.
      const fields = event.error.issues.map((i) => i.path.join(".")).join(", ");
      res.status(400).json({ error_message: "invalid_event", message: `Invalid event: ${fields}`, error: true });
      return;
    }
    res.json({ message: "ok", data: { outcome: await ingest(deps, event.data) }, error: false });
  });
  return router;
}
