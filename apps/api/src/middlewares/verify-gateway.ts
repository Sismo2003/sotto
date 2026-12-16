import { verifySignature } from "@sotto/contracts/signing";
import type { RequestHandler } from "express";

/** Needs the raw body (a Buffer): the signature covers the exact bytes received. */
export const verifyGateway = (secret: string): RequestHandler => (req, res, next) => {
  if (Buffer.isBuffer(req.body) && verifySignature(secret, req.headers, req.body)) return next();
  res.status(401).json({ error_message: "bad_signature", message: "Unauthorized", error: true });
};
