import { defineConfig } from "prisma/config";

// `generate` needs no database, so the URL may be missing; migrate commands fail clearly without it.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
