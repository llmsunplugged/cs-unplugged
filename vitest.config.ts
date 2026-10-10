import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // loading the Pyodide interpreter takes a few seconds on a cold run
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
