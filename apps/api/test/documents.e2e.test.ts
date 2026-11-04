import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MAIL_IN_SECRET, startApp, type TestApp } from "./harness";

const family = (displayName: string) => ({
  displayName,
  childFirstName: "Léa",
  childLastName: "Martin",
  cycle: "AAAAAAABBBBBBB",
  anchor: "2026-11-02",
});
const PDF = new TextEncoder().encode("%PDF-1.4\n");
const carnet = {
  name: "carnet.pdf",
  size: PDF.byteLength,
  mime: "application/pdf",
  category: "SCHOOL",
};

type Doc = { id: string; name: string; size: number; category: string };

// Files travel between the browser and the bucket; the API only signs and checks.
describe("shared documents", () => {
  let t: TestApp;
  let camille: string;
  let sam: string;
  let dana: string;

  beforeAll(async () => {
    t = await startApp({ storage: true });
    camille = await t.signIn("camille@test.local");
    sam = await t.signIn("sam@test.local");
    dana = await t.signIn("dana@test.local");
    await t.post("/families", family("Camille"), camille);
    const { token } = await (await t.post("/families/me/invites", {}, camille)).json();
    await t.post(`/invites/${token}/accept`, { displayName: "Sam" }, sam);
    await t.post("/families", family("Dana"), dana);
  }, 180_000);

  afterAll(async () => {
    await t?.stop();
  });

  /** What the web app does: ask for a signed URL, send the file there, then record it. */
  async function upload(cookie: string, file = carnet, bytes = PDF) {
    const ticket = await t.post("/documents/uploads", file, cookie);
    expect(ticket.status).toBe(201);
    const { objectKey, url } = await ticket.json();
    const put = await fetch(url, {
      method: "PUT",
      body: bytes,
      headers: { "content-type": file.mime },
    });
    expect(put.status).toBe(200);
    const saved = await t.post(
      "/documents",
      { objectKey, name: file.name, category: file.category },
      cookie,
    );
    return { objectKey, saved };
  }
  const list = async (cookie: string) =>
    (await (await t.get("/documents", cookie)).json()) as Doc[];

  it("stores a file sent by one parent and lets the other download it", async () => {
    const { saved } = await upload(camille);
    expect(saved.status).toBe(201);
    const doc = (await saved.json()) as Doc;
    expect(doc).toMatchObject({ name: "carnet.pdf", size: PDF.byteLength, category: "SCHOOL" });

    expect((await list(sam)).map((d) => d.id)).toEqual([doc.id]);
    const { url } = await (await t.get(`/documents/${doc.id}/download`, sam)).json();
    expect(new Uint8Array(await (await fetch(url)).arrayBuffer())).toEqual(PDF);
  });

  it("refuses a forbidden type or a file over 10 MB before any upload", async () => {
    const exe = { ...carnet, name: "jeu.exe", mime: "application/x-msdownload" };
    const huge = { ...carnet, size: 10 * 1024 * 1024 + 1 };
    expect((await t.post("/documents/uploads", exe, camille)).status).toBe(400);
    expect((await t.post("/documents/uploads", huge, camille)).status).toBe(400);
  });

  it("records only a file that really is in the bucket", async () => {
    const ticket = await (await t.post("/documents/uploads", carnet, camille)).json();
    const res = await t.post(
      "/documents",
      { objectKey: ticket.objectKey, name: "x.pdf", category: "OTHER" },
      camille,
    );
    expect(res.status).toBe(400);
  });

  it("refuses to record another family's file", async () => {
    const { objectKey } = await upload(camille);
    const res = await t.post("/documents", { objectKey, name: "vol.pdf", category: "OTHER" }, dana);
    expect(res.status).toBe(403);
  });

  it("keeps each family's documents to itself", async () => {
    const [doc] = await list(camille);
    expect(await list(dana)).toEqual([]);
    expect((await t.get(`/documents/${doc?.id}/download`, dana)).status).toBe(404);
  });

  it("renames, files and deletes a parent's upload", async () => {
    const doc = (await (await upload(sam)).saved.json()) as Doc;
    const patch = await t.call(
      "PATCH",
      `/documents/${doc.id}`,
      { name: "Bulletin", category: "ADMIN" },
      camille,
    );
    expect(await patch.json()).toMatchObject({ name: "Bulletin", category: "ADMIN" });
    expect((await t.call("DELETE", `/documents/${doc.id}`, undefined, camille)).status).toBe(204);
    expect((await list(camille)).map((d) => d.id)).not.toContain(doc.id);
  });

  it("never deletes a file that came with a mail", async () => {
    const worker = (path: string, body: unknown) =>
      fetch(`${t.base}/inbound${path}`, {
        method: "POST",
        headers: { authorization: `Bearer ${MAIL_IN_SECRET}`, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    const { child } = await (await t.get("/families/me", camille)).json();
    const mail = {
      childId: child.id,
      messageId: "<m@ecole>",
      fromAddr: "a@ecole",
      fromName: null,
      subject: "",
      text: "",
      skippedAttachments: [],
    };
    const { id: mailId } = await (await worker("/mails", mail)).json();
    await worker("/documents", {
      mailId,
      name: "menu.pdf",
      objectKey: `x/mail/${mailId}/1`,
      size: 1,
      mime: "application/pdf",
    });

    const fromMail = (await list(camille)).find((d) => d.name === "menu.pdf") as Doc;
    expect((await t.call("DELETE", `/documents/${fromMail.id}`, undefined, camille)).status).toBe(
      403,
    );
  });

  it("turns read-only when the trial is over and nothing is paid", async () => {
    await t.prisma.family.updateMany({
      where: { members: { some: { displayName: "Dana" } } },
      data: { trialEndsAt: new Date(Date.now() - 1000) },
    });
    expect((await t.post("/documents/uploads", carnet, dana)).status).toBe(403);
    expect((await t.get("/documents", dana)).status).toBe(200);
  });
});
