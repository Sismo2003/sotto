import { GatewaySecret } from "@sotto/contracts/signing";
import { z } from "zod";

const Env = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  API_HOST: z.string().default("127.0.0.1"),
  API_PORT: z.coerce.number().int().default(3000),
});

export const loadConfig = () => ({
  ...Env.parse(process.env),
  gatewaySecret: GatewaySecret.parse(process.env.GATEWAY_HMAC_SECRET),
});
