import { describe, expect, it } from "vitest";
import { HealthController } from "./health.controller";

describe("GET /health", () => {
  it("reports ok when the database answers", async () => {
    const controller = new HealthController({
      $queryRaw: async () => [{ "?column?": 1 }],
    } as never);
    expect(await controller.check()).toEqual({ status: "ok" });
  });
});
