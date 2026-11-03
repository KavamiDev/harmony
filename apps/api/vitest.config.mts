import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

// swc keeps the decorator metadata NestJS needs for dependency injection.
export default defineConfig({
  plugins: [
    swc.vite({
      tsconfigFile: false,
      module: { type: "es6" },
      jsc: {
        target: "es2022",
        parser: { syntax: "typescript", decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
      },
    }),
  ],
  test: { include: ["src/**/*.test.ts", "test/**/*.test.ts"], hookTimeout: 120_000 },
});
