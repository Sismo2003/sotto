// Gives the integration tests their own database (<name>_test), migrated from scratch on every run.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createDb } from "@sotto/db";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
    redisUrl: string;
  }
}

export default async function setup(project: TestProject) {
  if (!process.env.DATABASE_URL && existsSync(".env.dev")) process.loadEnvFile(".env.dev");
  const { DATABASE_URL, REDIS_URL } = process.env;
  if (!DATABASE_URL || !REDIS_URL) throw new Error("Integration tests need Postgres and Redis: run npm run setup:dev");

  const url = new URL(DATABASE_URL);
  const name = `${url.pathname.slice(1)}_test`;
  if (!/^[a-z0-9_]+$/.test(name)) throw new Error(`Unexpected database name: ${name}`);

  const admin = createDb(DATABASE_URL);
  await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await admin.$executeRawUnsafe(`CREATE DATABASE ${name}`);
  await admin.$disconnect();

  url.pathname = `/${name}`;
  execFileSync("npm", ["run", "-s", "-w", "@sotto/db", "migrate:deploy"], { env: { ...process.env, DATABASE_URL: url.href }, stdio: "pipe" });
  project.provide("databaseUrl", url.href);
  project.provide("redisUrl", REDIS_URL);
}
