import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "./harness";

describe("sign-in by mail code", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await startApp();
  }, 120_000);

  afterAll(async () => {
    await t?.stop();
  });

  it("refuses an anonymous visitor", async () => {
    expect((await t.get("/auth/me")).status).toBe(401);
  });

  it("signs in with the code received by mail, whatever the case of the address", async () => {
    expect((await t.post("/auth/code", { email: "Lea@Test.Local" })).status).toBe(204);
    const code = t.sent.get("lea@test.local");
    const res = await t.post("/auth/verify", { email: "lea@test.local", code });
    expect(res.status).toBe(200);
    const profile = await t.get("/auth/me", t.cookieOf(res));
    expect(profile.status).toBe(200);
    expect(await profile.json()).toMatchObject({ email: "lea@test.local" });
  });

  it("uses a code only once", async () => {
    await t.post("/auth/code", { email: "once@test.local" });
    const code = t.sent.get("once@test.local");
    expect((await t.post("/auth/verify", { email: "once@test.local", code })).status).toBe(200);
    expect((await t.post("/auth/verify", { email: "once@test.local", code })).status).toBe(401);
  });

  it("locks the code after five wrong attempts, even with the right one", async () => {
    await t.post("/auth/code", { email: "lock@test.local" });
    const code = t.sent.get("lock@test.local") as string;
    const wrong = code === "000000" ? "000001" : "000000";
    for (let i = 0; i < 5; i++)
      await t.post("/auth/verify", { email: "lock@test.local", code: wrong });
    expect((await t.post("/auth/verify", { email: "lock@test.local", code })).status).toBe(401);
  });

  it("rejects a malformed address at the door", async () => {
    expect((await t.post("/auth/code", { email: "pas-une-adresse" })).status).toBe(400);
  });

  it("ends the session on logout", async () => {
    const cookie = await t.signIn("bye@test.local");
    expect((await t.post("/auth/logout", {}, cookie)).status).toBe(204);
    expect((await t.get("/auth/me", cookie)).status).toBe(401);
  });
});
