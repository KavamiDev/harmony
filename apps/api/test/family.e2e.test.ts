import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "./harness";

const MONDAY = "2026-11-02";
const newFamily = {
  displayName: "Camille",
  childFirstName: "Léa",
  childLastName: "Martin",
  cycle: "AAAAAAABBBBBBB",
  anchor: MONDAY,
};

// Sign-ins stay under the 5 codes per minute allowed from one address.
describe("family and invitation", () => {
  let t: TestApp;
  let camille: string;
  let sam: string;
  let alex: string;

  beforeAll(async () => {
    t = await startApp();
    camille = await t.signIn("camille@test.local");
    sam = await t.signIn("sam@test.local");
    alex = await t.signIn("alex@test.local");
  }, 120_000);

  afterAll(async () => {
    await t?.stop();
  });

  const inviteFrom = async (cookie: string) => {
    const res = await t.post("/families/me/invites", {}, cookie);
    expect(res.status).toBe(201);
    return ((await res.json()) as { token: string }).token;
  };

  it("has no family before creating one", async () => {
    expect((await t.get("/families/me", camille)).status).toBe(404);
  });

  it("refuses a cycle that does not start on a Monday", async () => {
    const res = await t.post("/families", { ...newFamily, anchor: "2026-11-03" }, camille);
    expect(res.status).toBe(400);
  });

  it("needs the child's last name, for the address", async () => {
    const { childLastName: _, ...withoutLastName } = newFamily;
    expect((await t.post("/families", withoutLastName, camille)).status).toBe(400);
    const unusable = { ...newFamily, childLastName: "李" };
    expect((await t.post("/families", unusable, camille)).status).toBe(400);
  });

  it("creates the family, the child's address and the custody plan in one go", async () => {
    const res = await t.post("/families", newFamily, camille);
    expect(res.status).toBe(201);

    const family = await (await t.get("/families/me", camille)).json();
    expect(family).toMatchObject({
      name: "Famille de Léa",
      plan: "trialing",
      members: [{ displayName: "Camille", side: "A" }],
      child: { firstName: "Léa", custody: { cycle: "AAAAAAABBBBBBB", anchor: MONDAY } },
    });
    expect(family.child.mailLocal).toBe("lea.martin");
    expect(family.child.address).toBe("lea.martin@harmony.fr");
    expect(family.me).toMatchObject({ displayName: "Camille", side: "A" });
  });

  it("allows only one family per parent", async () => {
    expect((await t.post("/families", newFamily, camille)).status).toBe(409);
  });

  it("shows who invites, for which child, without signing in", async () => {
    const token = await inviteFrom(camille);
    const preview = await t.get(`/invites/${token}`);
    expect(await preview.json()).toEqual({ status: "ok", inviter: "Camille", child: "Léa" });
  });

  it("lets the second parent join on side B, once", async () => {
    const token = await inviteFrom(camille);
    const res = await t.post(`/invites/${token}/accept`, { displayName: "Sam" }, sam);
    expect(res.status).toBe(200);

    const family = await (await t.get("/families/me", sam)).json();
    expect(family.members).toEqual([
      { displayName: "Camille", side: "A" },
      { displayName: "Sam", side: "B" },
    ]);
    expect((await (await t.get(`/invites/${token}`)).json()).status).toBe("used");
    expect((await t.post(`/invites/${token}/accept`, { displayName: "Alex" }, alex)).status).toBe(
      409,
    );
  });

  it("refuses a third parent, even with a fresh invite", async () => {
    const token = await inviteFrom(camille);
    expect((await (await t.get(`/invites/${token}`)).json()).status).toBe("full");
    expect((await t.post(`/invites/${token}/accept`, { displayName: "Alex" }, alex)).status).toBe(
      409,
    );
  });

  it("refuses an expired invite", async () => {
    await t.post("/families", { ...newFamily, displayName: "Alex" }, alex);
    const token = await inviteFrom(alex);
    await t.prisma.invite.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await (await t.get(`/invites/${token}`)).json()).status).toBe("expired");
  });

  it("gives a namesake the next free address", async () => {
    // Alex's family above also has a Léa Martin.
    expect((await (await t.get("/families/me", alex)).json()).child.mailLocal).toBe("lea.martin2");
  });

  it("knows nothing about an unknown invite", async () => {
    expect(await (await t.get("/invites/nope")).json()).toEqual({ status: "invalid" });
    expect((await t.post("/invites/nope/accept", { displayName: "Sam" }, sam)).status).toBe(404);
  });

  it("refuses to invite without a family, and to join without signing in", async () => {
    const token = await inviteFrom(camille);
    expect((await t.post(`/invites/${token}/accept`, { displayName: "X" })).status).toBe(401);
    const lone = await t.signIn("lone@test.local");
    expect((await t.post("/families/me/invites", {}, lone)).status).toBe(403);
  });
});
