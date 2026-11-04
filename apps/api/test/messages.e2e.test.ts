import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "./harness";

const family = (displayName: string) => ({
  displayName,
  childFirstName: "Léa",
  childLastName: "Martin",
  cycle: "AAAAAAABBBBBBB",
  anchor: "2026-11-02",
});

// Camille and Sam share a family. Dana is alone in another one.
describe("messages between parents", () => {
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

  const thread = async (cookie: string, query = "") =>
    (await (await t.get(`/messages${query}`, cookie)).json()) as {
      id: string;
      body: string;
      createdAt: string;
    }[];

  it("shares one thread between the two parents, oldest first", async () => {
    expect((await t.post("/messages", { body: "Bonjour" }, camille)).status).toBe(201);
    await t.post("/messages", { body: "Bonjour Camille" }, sam);
    expect((await thread(sam)).map((m) => m.body)).toEqual(["Bonjour", "Bonjour Camille"]);
    expect(await thread(dana)).toEqual([]);
  });

  it("names the author by their side", async () => {
    const [first] = await thread(sam);
    expect(first).toMatchObject({ body: "Bonjour", author: { displayName: "Camille", side: "A" } });
  });

  it("pages back through older messages", async () => {
    const all = await thread(camille);
    const before = encodeURIComponent(all.at(-1)?.createdAt ?? "");
    const page = await thread(camille, `?before=${before}&limit=1`);
    expect(page.map((m) => m.body)).toEqual(["Bonjour"]);
  });

  it("can be neither edited nor deleted, even by the author", async () => {
    const id = (await thread(camille))[0]?.id;
    expect(id).toBeDefined();
    expect((await t.call("PATCH", `/messages/${id}`, { body: "Modifié" }, camille)).status).toBe(
      404,
    );
    expect((await t.call("DELETE", `/messages/${id}`, undefined, camille)).status).toBe(404);
  });

  it("refuses an empty message", async () => {
    expect((await t.post("/messages", { body: "   " }, camille)).status).toBe(400);
  });

  it("delivers a new message live to the other parent only", async () => {
    const forSam = await openStream(sam);
    const forDana = await openStream(dana);
    await t.post("/messages", { body: "En direct" }, camille);
    expect(await forSam.next()).toMatchObject({
      body: "En direct",
      author: { displayName: "Camille" },
    });
    await t.post("/messages", { body: "Chez Dana" }, dana);
    expect(await forDana.next()).toMatchObject({ body: "Chez Dana" });
    forSam.close();
    forDana.close();
  });

  it("turns read-only when the trial is over and nothing is paid", async () => {
    await t.prisma.family.updateMany({
      where: { members: { some: { displayName: "Dana" } } },
      data: { trialEndsAt: new Date(Date.now() - 1000) },
    });
    expect((await t.post("/messages", { body: "Encore" }, dana)).status).toBe(403);
    expect((await t.get("/messages", dana)).status).toBe(200);
  });

  /** Reads the server-sent events of /messages/stream, one `data:` line at a time. */
  async function openStream(cookie: string) {
    const abort = new AbortController();
    const res = await t.call("GET", "/messages/stream", undefined, cookie, abort.signal);
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    return {
      async next(): Promise<unknown> {
        for (;;) {
          const line = buffer.split("\n").find((l) => l.startsWith("data:"));
          if (line) {
            buffer = buffer.slice(buffer.indexOf(line) + line.length);
            return JSON.parse(line.slice("data:".length));
          }
          const { value } = await reader.read();
          buffer += decoder.decode(value);
        }
      },
      close: () => abort.abort(),
    };
  }
});
