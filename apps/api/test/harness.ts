import { execSync } from "node:child_process";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { GenericContainer, type StartedTestContainer, Wait } from "testcontainers";
import { AppModule } from "../src/app.module";
import { LoginCodeMailer } from "../src/auth/login-code.mailer";
import { type NoticeMail, NotificationMailer } from "../src/notifications/notification.mailer";
import { NotificationSender } from "../src/notifications/notification.sender";
import { PrismaService } from "../src/prisma/prisma.service";
import { StorageService } from "../src/storage/storage.service";

export const MAIL_IN_SECRET = "test-mail-in-secret";
export const STRIPE_WEBHOOK_SECRET = "whsec_test";

/**
 * An S3 stand-in for Cloudflare R2, with an empty bucket. S3Mock does not check
 * signatures: the flow is tested here, the signing is the AWS SDK's job.
 */
async function startStorage() {
  const s3 = await new GenericContainer("adobe/s3mock:latest")
    .withEnvironment({ COM_ADOBE_TESTING_S3MOCK_STORE_INITIAL_BUCKETS: "documents" })
    .withExposedPorts(9090)
    .withWaitStrategy(Wait.forListeningPorts())
    .start();
  Object.assign(process.env, {
    S3_ENDPOINT: `http://${s3.getHost()}:${s3.getMappedPort(9090)}`,
    S3_BUCKET: "documents",
    S3_ACCESS_KEY_ID: "test",
    S3_SECRET_ACCESS_KEY: "test",
  });
  return s3;
}

// The real application on a real Postgres. Only the outgoing mail is captured.
export async function startApp(options: { storage?: boolean } = {}) {
  Object.assign(process.env, {
    MAIL_IN_SECRET,
    STRIPE_WEBHOOK_SECRET,
    STRIPE_PAYMENT_LINK: "https://buy.stripe.com/test_harmony",
  });
  const storage: StartedTestContainer | null = options.storage ? await startStorage() : null;
  const db: StartedPostgreSqlContainer = await new PostgreSqlContainer(
    "postgres:17-alpine",
  ).start();
  process.env.DATABASE_URL = db.getConnectionUri();
  execSync("pnpm exec prisma migrate deploy", { env: process.env, stdio: "pipe" });

  const sent = new Map<string, string>();
  const notices: (NoticeMail & { to: string })[] = [];
  const mailDown = { on: false };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(LoginCodeMailer)
    .useValue({ send: async (to: string, code: string) => sent.set(to, code) })
    .overrideProvider(NotificationMailer)
    .useValue({
      send: async (to: string, mail: NoticeMail) => {
        if (mailDown.on) throw new Error("mail provider down");
        notices.push({ to, ...mail });
      },
    })
    .compile();
  const app: INestApplication = moduleRef.createNestApplication({ rawBody: true });
  await app.listen(0);
  const base = await app.getUrl();
  process.env.API_URL = base; // links handed out by the API (calendar feed) point here

  const call = (
    method: string,
    path: string,
    body?: unknown,
    cookie?: string,
    signal?: AbortSignal,
  ) =>
    fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(cookie ? { cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });

  return {
    base,
    sent,
    /** Notification mails, in the order they were sent (asynchronously, after the request). */
    notices,
    /** While on, every notification mail fails as if the provider were down. */
    mailDown,
    prisma: app.get(PrismaService),
    storage: app.get(StorageService),
    /** What the one-minute sweep does, without waiting for it. */
    wakeNotifications: () => app.get(NotificationSender).wake(),
    call,
    get: (path: string, cookie?: string) => call("GET", path, undefined, cookie),
    post: (path: string, body: unknown = {}, cookie?: string) => call("POST", path, body, cookie),
    cookieOf: (res: Response) => res.headers.get("set-cookie")?.split(";")[0] ?? "",

    /** Signs in through the real code flow and returns the session cookie. */
    async signIn(email: string) {
      await call("POST", "/auth/code", { email });
      const res = await call("POST", "/auth/verify", { email, code: sent.get(email) });
      return res.headers.get("set-cookie")?.split(";")[0] ?? "";
    },

    async stop() {
      await app.close();
      await db.stop();
      await storage?.stop();
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof startApp>>;
