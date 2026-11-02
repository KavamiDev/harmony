import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

// swc keeps the decorator metadata NestJS needs for dependency injection.
export default defineConfig({
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: { include: ["src/**/*.test.ts"] },
});
