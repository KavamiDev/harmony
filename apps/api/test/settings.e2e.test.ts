import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "./harness";

const family = (displayName: string) => ({
  displayName,
  childFirstName: "Léa",
  childLastName: "Martin",
  cycle: "AAAAAAABBBBBBB",
  anchor: "2026-11-02",
});
const override = { kind: "OVERRIDE", startDate: "2026-11-04", endDate: "2026-11-05", side: "B" };

// Camille (A) and Sam (B) share a family. Dana is alone in another one.
describe("settings: calendar link and account deletion", () => {
  let t: TestApp;
  let camille: string;
  let sam: string;
  let dana: string;

  const invite = async (from: string, email: string, displayName: string) => {
    const { token } = await (await t.post("/families/me/invites", {}, from)).json();
    const cookie = await t.signIn(email);
    expect((await t.post(`/invites/${token}/accept`, { displayName }, cookie)).status).toBe(200);
    return cookie;
  };
  const sides = async (cookie: string) =>
    (
      (await (await t.get("/families/me", cookie)).json()).members as {
        displayName: string;
        side: string;
      }[]
    )
      .map((m) => `${m.side}:${m.displayName}`)
      .join(" ");

  beforeAll(async () => {
    t = await startApp({ storage: true });
    camille = await t.signIn("camille@test.local");
    dana = await t.signIn("dana@test.local");
    await t.post("/families", family("Camille"), camille);
    sam = await invite(camille, "sam@test.local", "Sam");
    await t.post("/families", family("Dana"), dana);
  }, 180_000);

  afterAll(async () => {
    await t?.stop();
  });

  describe("calendar link", () => {
    it("serves custody and appointments to calendar apps, without a session", async () => {
      expect(await (await t.get("/calendar-feed", camille)).json()).toEqual({
        active: false,
        createdAt: null,
      });
      const change = await (await t.post("/custody/changes", override, sam)).json();
      await t.post(`/custody/changes/${change.id}/accept`, {}, camille);
      await t.post(
        "/events",
        { title: "Dentiste, contrôle", startsAt: "2026-11-20T14:00:00.000Z", place: "Cabinet" },
        sam,
      );

      const { url } = await (await t.post("/calendar-feed", {}, camille)).json();
      expect(url.startsWith(`${t.base}/ical/`)).toBe(true);
      expect(url).toMatch(/\/ical\/[0-9a-f]{48}\.ics$/);
      const res = await fetch(url);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/calendar");
      const ics = await res.text();
      expect(ics).toContain("X-WR-CALNAME:Garde de Léa");
      // The accepted change splits Camille's week: Sam has Léa on the 4th and 5th.
      expect(ics).toContain(
        "DTSTART;VALUE=DATE:20261104\r\nDTEND;VALUE=DATE:20261106\r\nSUMMARY:Léa chez Sam",
      );
      expect(ics).toContain("SUMMARY:Dentiste\\, contrôle");
      expect((await (await t.get("/calendar-feed", camille)).json()).active).toBe(true);
    });

    it("stops the old link when a new one is made, and when it is revoked", async () => {
      const first = (await (await t.post("/calendar-feed", {}, sam)).json()).url;
      const second = (await (await t.post("/calendar-feed", {}, sam)).json()).url;
      expect((await fetch(first)).status).toBe(404);
      expect((await fetch(second)).status).toBe(200);

      expect((await t.call("DELETE", "/calendar-feed", undefined, sam)).status).toBe(204);
      expect((await fetch(second)).status).toBe(404);
      expect((await (await t.get("/calendar-feed", sam)).json()).active).toBe(false);
    });

    it("answers 404 to anything that is not a live token", async () => {
      expect((await fetch(`${t.base}/ical/nope.ics`)).status).toBe(404);
      expect((await fetch(`${t.base}/ical/${"0".repeat(48)}.ics`)).status).toBe(404);
    });
  });

  describe("account deletion", () => {
    it("removes a parent; the family stays with the other one, history included", async () => {
      await t.post("/messages", { body: "Je prends le relais samedi." }, sam);
      const pending = await (await t.post("/custody/changes", override, camille)).json();
      const samInvite = (await (await t.post("/families/me/invites", {}, sam)).json()).token;
      const samFeed = (await (await t.post("/calendar-feed", {}, sam)).json()).url;

      expect((await t.call("DELETE", "/auth/me", undefined, sam)).status).toBe(204);
      expect((await t.get("/auth/me", sam)).status).toBe(401);
      expect(await t.prisma.user.count({ where: { email: "sam@test.local" } })).toBe(0);

      expect(await sides(camille)).toBe("A:Camille");
      const messages = await (await t.get("/messages", camille)).json();
      expect(messages.at(-1)).toMatchObject({ body: "Je prends le relais samedi.", author: null });
      const changes = (await (await t.get("/custody/changes", camille)).json()) as {
        id: string;
        status: string;
      }[];
      expect(changes.find((c) => c.id === pending.id)?.status).toBe("CANCELLED");
      expect((await fetch(samFeed)).status).toBe(404);
      expect((await (await t.get(`/invites/${samInvite}`)).json()).status).toBe("invalid");
    });

    it("lets a new parent take the free side, even side A", async () => {
      const alex = await invite(camille, "alex@test.local", "Alex");
      expect(await sides(camille)).toBe("A:Camille B:Alex");
      await t.call("DELETE", "/auth/me", undefined, camille);
      await invite(alex, "jo@test.local", "Jo");
      expect(await sides(alex)).toBe("A:Jo B:Alex");
    });

    it("deletes the family and its files with its last parent", async () => {
      const ticket = await (
        await t.post(
          "/documents/uploads",
          { name: "a.pdf", size: 9, mime: "application/pdf", category: "SCHOOL" },
          dana,
        )
      ).json();
      await fetch(ticket.url, {
        method: "PUT",
        body: "%PDF-1.4\n",
        headers: { "content-type": "application/pdf" },
      });
      await t.post(
        "/documents",
        { objectKey: ticket.objectKey, name: "a.pdf", category: "SCHOOL" },
        dana,
      );
      const familyId = (await (await t.get("/families/me", dana)).json()).id;
      expect(await t.storage.head(ticket.objectKey)).not.toBeNull();

      expect((await t.call("DELETE", "/auth/me", undefined, dana)).status).toBe(204);
      expect(await t.prisma.family.count({ where: { id: familyId } })).toBe(0);
      expect(await t.prisma.document.count({ where: { familyId } })).toBe(0);
      expect(await t.storage.head(ticket.objectKey)).toBeNull();
    });
  });
});
