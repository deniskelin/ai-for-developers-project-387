import path from "node:path";
import { defineConfig } from "vitest/config";
import { alias } from "./vite.alias.ts";

const root = import.meta.dirname;

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "server",
          environment: "node",
          include: ["tests/server/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "client",
          environment: "jsdom",
          include: ["tests/client/**/*.test.{ts,tsx}"],
          setupFiles: [path.resolve(root, "tests/setup.ts")],
        },
      },
    ],
  },
});
