import type { MailStore } from "./handle";

/** The part of Cloudflare's R2Bucket binding we use. */
interface Bucket {
  put(
    key: string,
    value: Uint8Array,
    options: { httpMetadata: { contentType: string } },
  ): Promise<unknown>;
}

export interface Env {
  MAIL_DOMAIN: string;
  API_URL: string;
  MAIL_IN_SECRET: string; // shared with the API, lives only in Worker secrets
  DOCUMENTS: Bucket;
}

/** Files go to R2 through the binding; everything else goes through the API's /inbound routes. */
export function apiStore(env: Env, http: typeof fetch = fetch): MailStore {
  async function call(method: string, path: string, body?: unknown) {
    const res = await http(`${env.API_URL}/inbound${path}`, {
      method,
      headers: {
        authorization: `Bearer ${env.MAIL_IN_SECRET}`,
        "content-type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status}`);
    return res.json();
  }

  return {
    findChild: (local) => call("GET", `/children/${encodeURIComponent(local)}`),
    async insertMail(row) {
      const saved = (await call("POST", "/mails", row)) as { id: string | null };
      return saved.id;
    },
    async upload(objectKey, bytes, mime) {
      await env.DOCUMENTS.put(objectKey, bytes, { httpMetadata: { contentType: mime } });
    },
    async insertDocument(row) {
      await call("POST", "/documents", row);
    },
  };
}
