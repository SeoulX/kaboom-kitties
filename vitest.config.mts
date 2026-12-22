import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    globals: false,
    coverage: {
      provider: "v8",
      include: ["src/lib/game-engine/**/*.ts"],
      exclude: ["src/lib/game-engine/**/*.test.ts", "src/lib/game-engine/index.ts"],
    },
  },
});
