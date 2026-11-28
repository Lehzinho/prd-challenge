import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// DB-backed tests (real Postgres). Not part of `npm run check`; run with `npm run test:db`.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["src/**/*.db-test.ts"],
    fileParallelism: false, // the DB tests share Ana's calendar and the outbox; run files one at a time
  },
});
