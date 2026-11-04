import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MAIL_IN_SECRET, startApp, type TestApp } from "./harness";

const family = (displayName: string) => ({
  displayName,
  childFirstName: "Léa",
  childLastName: "Martin",
  cycle: "AAAAAAABBBBBBB",
  anchor: "2026-11-02",
});
const school = (childId: string, messageId = "<abc@ecole.example>") => ({
  childId,
  messageId,
  fromAddr: "secretariat@ecole.example",
  fromName: "Ecole Jules-Verne",
  subject: "Sortie au musée",
  text: "Bonjour, voici l'autorisation pour jeudi.",
  skippedAttachments: [{ name: "virus.exe", reason: "type" }],
});

// The mail-in Worker speaks to /inbound with a shared secret. Parents read /mails.
describe("the child's mail", () => {
  let t: TestApp;
  let camille: string;
  let dana: string;
  let child: { id: string; mailLocal: string };

  const worker = (method: string, path: string, body?: unknown, secret = MAIL_IN_SECRET) =>
    fetch(`${t.base}/inbound${path}`, {
      method,
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  beforeAll(async () => {
    t = await startApp();
    camille = await t.signIn("camille@test.local");
    dana = await t.signIn("dana@test.local");
    await t.post("/families", family("Camille"), camille);
    await t.post("/families", family("Dana"), dana);
    child = (await (await t.get("/families/me", camille)).json()).child;
  }, 120_000);

  afterAll(async () => {
    await t?.stop();
  });

  it("only answers the Worker", async () => {
    expect((await worker("GET", `/children/${child.mailLocal}`, undefined, "wrong")).status).toBe(
      401,
    );
    expect((await t.get(`/inbound/children/${child.mailLocal}`, camille)).status).toBe(401);
  });

  it("finds the child behind an address, and no one behind an unknown one", async () => {
    const found = await (await worker("GET", `/children/${child.mailLocal}`)).json();
    expect(found).toMatchObject({ id: child.id });
    expect((await worker("GET", "/children/tom.zzzz")).status).toBe(404);
  });

  it("stores a mail once, however many times it is delivered", async () => {
    const first = await (await worker("POST", "/mails", school(child.id))).json();
    expect(first.id).toEqual(expect.any(String));
    expect(await (await worker("POST", "/mails", school(child.id))).json()).toEqual({ id: null });
  });

  it("shows the mail and its attachments to the parents only", async () => {
    const { id } = await (await worker("POST", "/mails", school(child.id, "<doc@ecole>"))).json();
    const pdf = {
      mailId: id,
      name: "autorisation.pdf",
      objectKey: `f/mail/${id}/1`,
      size: 9,
      mime: "application/pdf",
    };
    expect((await worker("POST", "/documents", pdf)).status).toBe(201);

    const list = await (await t.get("/mails", camille)).json();
    expect(list.map((m: { subject: string }) => m.subject)).toEqual([
      "Sortie au musée",
      "Sortie au musée",
    ]);
    const mail = await (await t.get(`/mails/${id}`, camille)).json();
    expect(mail).toMatchObject({
      fromName: "Ecole Jules-Verne",
      text: "Bonjour, voici l'autorisation pour jeudi.",
      skippedAttachments: [{ name: "virus.exe", reason: "type" }],
      documents: [{ name: "autorisation.pdf", size: 9, category: "OTHER" }],
    });

    expect(await (await t.get("/mails", dana)).json()).toEqual([]);
    expect((await t.get(`/mails/${id}`, dana)).status).toBe(404);
  });

  it("keeps receiving mail when the family is read-only", async () => {
    await t.prisma.family.updateMany({ data: { trialEndsAt: new Date(Date.now() - 1000) } });
    expect((await worker("POST", "/mails", school(child.id, "<late@ecole>"))).status).toBe(201);
    expect((await (await t.get("/mails", camille)).json()).length).toBe(3);
  });
});
