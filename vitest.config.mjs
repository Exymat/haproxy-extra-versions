import { join } from "node:path";
import { defineConfig } from "vitest/config";

import { coreRoot } from "./scripts/lib/pack.mjs";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["test/unit/**/*.test.ts", "test/compat/**/*.test.mjs"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      thresholds: { branches: 100, functions: 100, lines: 100, statements: 100 },
    },
  },
  resolve: {
    // The tests run the core's real loaders and diagnostics against the pack's artifacts.
    alias: {
      "@core-test": join(coreRoot, "test"),
      "@core": join(coreRoot, "src"),
      vscode: join(coreRoot, "test/__mocks__/vscode.ts"),
    },
    dedupe: ["vitest"],
  },
});
