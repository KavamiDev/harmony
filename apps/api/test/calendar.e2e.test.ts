import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "./harness";

const MONDAY = "2026-11-02";
const ALTERNATE = "AAAAAAABBBBBBB";
const family = (displayName: string) => ({
  displayName,
  childFirstName: "Léa",
  childLastName: "Martin",
  cycle: ALTERNATE,
  anchor: MONDAY,
});
const override = { kind: "OVERRIDE", startDate: "2026-11-04", endDate: "2026-11-05", side: "B" };
const cycle223 = { kind: "CYCLE", cycle: "AABBAAABBAABBB", anchor: MONDAY, handoverTime: "17:30" };

// Camille and Sam share a family. Dana is alone in another one.
describe("custody calendar and appointments", () => {
  let t: TestApp;
  let camille: string;
  let sam: string;
  let dana: string;

  beforeAll(async () => {
    t = await startApp();
    camille = await t.signIn("camille@test.local");
    sam = await t.signIn("sam@test.local");
    dana = await t.signIn("dana@test.local");
    await t.post("/families", family("Camille"), camille);
    const { token } = await (await t.post("/families/me/invites", {}, camille)).json();
    await t.post(`/invites/${token}/accept`, { displayName: "Sam" }, sam);
    await t.post("/families", family("Dana"), dana);
  }, 120_000);

  afterAll(async () => {
    await t?.stop();
  });

  const sidesOf = async (cookie: string, from: string, to: string) => {
    const days = (await (await t.get(`/custody?from=${from}&to=${to}`, cookie)).json()) as {
      side: string;
    }[];
    return days.map((d) => d.side).join("");
  };
  const propose = async (cookie: string, change: object) => {
    const res = await t.post("/custody/changes", change, cookie);
    expect(res.status).toBe(201);
    return (await res.json()) as { id: string; status: string };
  };

  it("shows who has the child each day, from the cycle", async () => {
    expect(await sidesOf(camille, MONDAY, "2026-11-15")).toBe(ALTERNATE);
  });

  it("changes nothing until the other parent accepts", async () => {
    const change = await propose(sam, override);
    expect(change.status).toBe("PENDING");
    expect(await sidesOf(camille, "2026-11-04", "2026-11-05")).toBe("AA");

    expect((await t.post(`/custody/changes/${change.id}/accept`, {}, sam)).status).toBe(403);
    expect((await t.post(`/custody/changes/${change.id}/accept`, {}, camille)).status).toBe(200);
    expect(await sidesOf(sam, "2026-11-04", "2026-11-05")).toBe("BB");
    expect((await t.post(`/custody/changes/${change.id}/decline`, {}, camille)).status).toBe(409);
  });

  it("keeps the rhythm when the new one is declined", async () => {
    const change = await propose(camille, cycle223);
    expect((await t.post(`/custody/changes/${change.id}/decline`, {}, sam)).status).toBe(200);
    const mine = await (await t.get("/families/me", camille)).json();
    expect(mine.child.custody.cycle).toBe(ALTERNATE);
  });

  it("applies a new rhythm once accepted", async () => {
    const change = await propose(camille, cycle223);
    await t.post(`/custody/changes/${change.id}/accept`, {}, sam);
    const mine = await (await t.get("/families/me", sam)).json();
    expect(mine.child.custody).toEqual({
      cycle: "AABBAAABBAABBB",
      anchor: MONDAY,
      handoverTime: "17:30",
    });
  });

  it("lets only the author withdraw a pending proposal", async () => {
    const change = await propose(camille, override);
    expect((await t.post(`/custody/changes/${change.id}/cancel`, {}, sam)).status).toBe(403);
    expect((await t.post(`/custody/changes/${change.id}/cancel`, {}, camille)).status).toBe(200);
    expect((await t.post(`/custody/changes/${change.id}/accept`, {}, sam)).status).toBe(409);
  });

  it("applies at once for a parent alone in the family", async () => {
    expect((await propose(dana, override)).status).toBe("ACCEPTED");
    expect(await sidesOf(dana, "2026-11-04", "2026-11-05")).toBe("BB");
  });

  it("hides one family's changes from another", async () => {
    const change = await propose(sam, override);
    expect((await t.post(`/custody/changes/${change.id}/accept`, {}, dana)).status).toBe(404);
    const danas = (await (await t.get("/custody/changes", dana)).json()) as { id: string }[];
    expect(danas.map((c) => c.id)).not.toContain(change.id);
    expect((await (await t.get("/custody/changes", camille)).json()).length).toBe(5);
  });

  it("refuses an override ending before it starts, or longer than three months", async () => {
    const backwards = { ...override, startDate: "2026-11-05", endDate: "2026-11-04" };
    const tooLong = { ...override, endDate: "2027-03-01" };
    expect((await t.post("/custody/changes", backwards, sam)).status).toBe(400);
    expect((await t.post("/custody/changes", tooLong, sam)).status).toBe(400);
  });

  it("shares appointments between the two parents only", async () => {
    const dentist = { title: "Dentiste", startsAt: "2026-11-10T14:00:00.000Z", allDay: false };
    const res = await t.post("/events", dentist, camille);
    expect(res.status).toBe(201);
    const { id } = await res.json();

    const range = "from=2026-11-01T00:00:00.000Z&to=2026-12-01T00:00:00.000Z";
    const seen = await (await t.get(`/events?${range}`, sam)).json();
    expect(seen).toMatchObject([{ id, title: "Dentiste" }]);
    expect(await (await t.get(`/events?${range}`, dana)).json()).toEqual([]);

    expect((await t.call("DELETE", `/events/${id}`, undefined, dana)).status).toBe(404);
    expect((await t.call("DELETE", `/events/${id}`, undefined, sam)).status).toBe(204);
  });

  it("turns a family read-only when the trial is over and nothing is paid", async () => {
    await t.prisma.family.updateMany({
      where: { members: { some: { displayName: "Dana" } } },
      data: { trialEndsAt: new Date(Date.now() - 1000) },
    });
    const party = { title: "Anniversaire", startsAt: "2026-11-20T12:00:00.000Z", allDay: true };
    expect((await t.post("/events", party, dana)).status).toBe(403);
    expect((await t.post("/custody/changes", override, dana)).status).toBe(403);
    expect((await t.get("/custody/changes", dana)).status).toBe(200);
  });
});
