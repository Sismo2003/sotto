// Payloads that travel through the queues (ADR 0004).
import { z } from "zod";

export const TURNS_QUEUE = "turns";
export const TurnJob = z.object({ spaceId: z.string() });
export type TurnJob = z.infer<typeof TurnJob>;
