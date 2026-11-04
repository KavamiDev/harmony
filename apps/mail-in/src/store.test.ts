import { describe, expect, it } from "vitest";
import { apiStore, type Env } from "./store";

const env = (puts: string[] = []): Env => ({
  MAIL_DOMAIN: "harmony.fr",
  API_URL: "https://api.test",
  MAIL_IN_SECRET: "s3cret",
  DOCUMENTS: { put: async (key) => puts.push(key) },
});

/** A fake API answering one status and body, remembering what it was asked. */
function fakeApi(status: number, body: unknown = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const http = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  }) as typeof fetch;
  return { http, calls };
}

describe("apiStore", () => {
  it("authenticates every call with the shared secret", async () => {
    const api = fakeApi(200, { id: "c1", familyId: "f1" });
    expect(await apiStore(env(), api.http).findChild("lea.martin")).toEqual({
      id: "c1",
      familyId: "f1",
    });
    expect(api.calls[0]?.url).toBe("https://api.test/inbound/children/lea.martin");
    expect(new Headers(api.calls[0]?.init.headers).get("authorization")).toBe("Bearer s3cret");
  });

  it("reads an unknown address as no child", async () => {
    expect(await apiStore(env(), fakeApi(404).http).findChild("tom.zzzz")).toBeNull();
  });

  it("reads a second delivery as no new mail", async () => {
    expect(
      await apiStore(env(), fakeApi(200, { id: null }).http).insertMail({} as never),
    ).toBeNull();
  });

  it("fails loudly when the API is down, so Cloudflare retries", async () => {
    await expect(apiStore(env(), fakeApi(503).http).insertMail({} as never)).rejects.toThrow("503");
  });

  it("puts attachments in the bucket under their key", async () => {
    const puts: string[] = [];
    await apiStore(env(puts), fakeApi(200).http).upload(
      "f1/mail/m1/1-a.pdf",
      new Uint8Array(1),
      "application/pdf",
    );
    expect(puts).toEqual(["f1/mail/m1/1-a.pdf"]);
  });
});
