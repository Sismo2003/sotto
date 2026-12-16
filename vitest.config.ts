import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["{apps,packages,plugins}/*/test/**/*.test.ts"], exclude: ["**/*.integration.test.ts", "**/node_modules/**"] } },
      {
        test: {
          name: "integration", // needs Postgres and Redis: npm run setup:dev
          include: ["{apps,packages,plugins}/*/test/**/*.integration.test.ts", "test/**/*.integration.test.ts"],
          globalSetup: "./test/global-setup.ts",
          testTimeout: 20_000,
        },
      },
    ],
  },
});
