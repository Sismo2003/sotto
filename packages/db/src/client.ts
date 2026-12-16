import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/client.js";

export const createDb = (connectionString: string) => new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

export type Db = PrismaClient;
