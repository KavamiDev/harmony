import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MAIL_IN_SECRET, startApp, type TestApp } from "./harness";

const family = (displayName: string) => ({
  displayName,
  childFirstName: "Léa",
  childLastName: "Martin",
  cycle: "AAAAAAABBBBBBB",
  anchor: "2026-11-02",
});
const override = { kind: "OVERRIDE", startDate: "2026-11-04", endDate: "2026-11-05", side: "B" };

// Camille (side A) and Sam (side B) share a family. Dana is alone in another one.
describe("notification mails", () => {
  let t: TestApp;
  let camille: string;
  let sam: string;
  let dana: string;
  let childId: string;

  /** Every queued notice has been sent or skipped. */
  const settled = () =>
    vi.waitFor(async () => {
      expect(await t.prisma.notification.count({ where: { sentAt: null } })).toBe(0);
    });
  const received = () => t.notices.map((n) => `${n.to}: ${n.subject}`);
  const schoolMail = (messageId: string) =>
    fetch(`${t.base}/inbound/mails`, {
      method: "POST",
      headers: { authorization: `Bearer ${MAIL_IN_SECRET}`, "content-type": "application/json" },
      body: JSON.stringify({
        childId,
        messageId,
        fromAddr: "secretariat@ecole.example",
        fromName: "Ecole Jules-Verne",
        subject: "Sortie au musée",
        text: "Bonjour.",
        skippedAttachments: [],
      }),
    });

  beforeAll(async () => {
    t = await startApp();
    camille = await t.signIn("camille@test.local");
    sam = await t.signIn("sam@test.local");
    dana = await t.signIn("dana@test.local");
    await t.post("/families", family("Camille"), camille);
    const { token } = await (await t.post("/families/me/invites", {}, camille)).json();
    await t.post(`/invites/${token}/accept`, { displayName: "Sam" }, sam);
    await t.post("/families", family("Dana"), dana);
    childId = (await (await t.get("/families/me", camille)).json()).child.id;
  }, 120_000);

  afterAll(async () => {
    await t?.stop();
  });

  beforeEach(async () => {
    await settled();
    t.notices.length = 0;
  });

  it("tells the other parent about a message, at most once per half hour", async () => {
    await t.post("/messages", { body: "Je passe la prendre à 18 h." }, camille);
    await t.post("/messages", { body: "Et son sac de sport." }, camille);
    await settled();
    expect(received()).toEqual(["sam@test.local: Camille vous a écrit sur Harmony"]);
    expect(t.notices[0]?.text).toContain("« Je passe la prendre à 18 h. »");
    expect(await t.prisma.notification.count({ where: { skipped: "throttled" } })).toBe(1);
  });

  it("tells both parents about a mail for the child, once even if delivered twice", async () => {
    await schoolMail("<sortie@ecole>");
    await schoolMail("<sortie@ecole>");
    await settled();
    expect(received().sort()).toEqual([
      "camille@test.local: Nouveau mail pour Léa : Sortie au musée",
      "sam@test.local: Nouveau mail pour Léa : Sortie au musée",
    ]);
  });

  it("asks the other parent to answer a change, then tells the author", async () => {
    const change = await (await t.post("/custody/changes", override, sam)).json();
    await settled();
    expect(received()).toEqual(["camille@test.local: Sam propose un changement de garde"]);
    expect(t.notices[0]?.text).toContain("Léa chez Sam du mercredi 4 au jeudi 5 novembre");

    t.notices.length = 0;
    await t.post(`/custody/changes/${change.id}/decline`, {}, camille);
    await settled();
    expect(received()).toEqual(["sam@test.local: Camille a refusé votre demande"]);
  });

  it("tells no one when the author withdraws, or is alone in the family", async () => {
    const change = await (await t.post("/custody/changes", override, sam)).json();
    await settled();
    t.notices.length = 0;
    await t.post(`/custody/changes/${change.id}/cancel`, {}, sam);
    await t.post("/custody/changes", override, dana);
    await settled();
    expect(received()).toEqual([]);
  });

  it("follows each parent's settings", async () => {
    expect(await (await t.get("/families/me/notifications", sam)).json()).toEqual({
      mail: true,
      message: true,
      change: true,
    });
    const res = await t.call("PATCH", "/families/me/notifications", { mail: false }, sam);
    expect(await res.json()).toEqual({ mail: false, message: true, change: true });
    expect((await t.call("PATCH", "/families/me/notifications", { mail: "non" }, sam)).status).toBe(
      400,
    );

    await schoolMail("<kermesse@ecole>");
    await settled();
    expect(received()).toEqual(["camille@test.local: Nouveau mail pour Léa : Sortie au musée"]);
  });

  it("keeps a notice whose sending failed, to try again later", async () => {
    t.mailDown.on = true;
    const { id } = await (await t.post("/messages", { body: "Bonne nuit." }, sam)).json();
    await vi.waitFor(async () => {
      const notice = await t.prisma.notification.findFirstOrThrow({ where: { refId: id } });
      expect(notice).toMatchObject({ attempts: 1, sentAt: null });
    });
    t.mailDown.on = false;
    // The next sweep picks it up once the retry delay has passed.
    await t.prisma.notification.updateMany({ where: { refId: id }, data: { claimedAt: null } });
    t.wakeNotifications();
    await settled();
    expect(received()).toEqual(["camille@test.local: Sam vous a écrit sur Harmony"]);
  });
});
