import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { STRIPE_WEBHOOK_SECRET, startApp, type TestApp } from "./harness";

const family = {
  displayName: "Camille",
  childFirstName: "Léa",
  childLastName: "Martin",
  cycle: "AAAAAAABBBBBBB",
  anchor: "2026-11-02",
};
const DAY = 86_400_000;

// Stripe signs `${timestamp}.${body}` with the endpoint secret.
const stripeHeader = (body: string, secret = STRIPE_WEBHOOK_SECRET) => {
  const t = Math.floor(Date.now() / 1000);
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
};
const paid = (familyId: string) => ({
  type: "checkout.session.completed",
  data: {
    object: {
      mode: "subscription",
      payment_status: "paid",
      client_reference_id: familyId,
      customer: "cus_camille",
    },
  },
});
const renewed = (end: number) => ({
  type: "invoice.paid",
  data: {
    object: {
      billing_reason: "subscription_cycle",
      customer: "cus_camille",
      lines: { data: [{ period: { end: Math.floor(end / 1000) } }] },
    },
  },
});

describe("yearly plan through Stripe", () => {
  let t: TestApp;
  let camille: string;
  let familyId: string;

  const stripe = (event: object, secret?: string) => {
    const body = JSON.stringify(event);
    return fetch(`${t.base}/stripe/webhook`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "stripe-signature": stripeHeader(body, secret),
      },
      body,
    });
  };
  const me = async () => (await t.get("/families/me", camille)).json();

  beforeAll(async () => {
    t = await startApp();
    camille = await t.signIn("camille@test.local");
    familyId = (await (await t.post("/families", family, camille)).json()).id;
  }, 120_000);

  afterAll(async () => {
    await t?.stop();
  });

  it("gives a payment link that names the family", async () => {
    const { paymentUrl, plan } = await me();
    expect(plan).toBe("trialing");
    expect(paymentUrl).toBe(`https://buy.stripe.com/test_harmony?client_reference_id=${familyId}`);
  });

  it("refuses an event Stripe did not sign", async () => {
    expect((await stripe(paid(familyId), "whsec_other")).status).toBe(400);
    expect((await me()).plan).toBe("trialing");
  });

  it("turns a read-only family back on once paid, for a year", async () => {
    await t.prisma.family.update({
      where: { id: familyId },
      data: { trialEndsAt: new Date(Date.now() - DAY) },
    });
    expect((await me()).plan).toBe("expired");
    expect((await t.post("/messages", { body: "Bonjour" }, camille)).status).toBe(403);

    expect((await stripe(paid(familyId))).status).toBe(200);
    const after = await me();
    expect(after.plan).toBe("active");
    expect(Date.parse(after.paidUntil) - Date.now()).toBeGreaterThan(365 * DAY);
    expect((await t.post("/messages", { body: "Bonjour" }, camille)).status).toBe(201);
  });

  it("extends the plan on each yearly renewal", async () => {
    const end = Date.now() + 730 * DAY;
    expect((await stripe(renewed(end))).status).toBe(200);
    expect(Date.parse((await me()).paidUntil)).toBe(Math.floor(end / 1000) * 1000 + DAY);
  });

  it("accepts, and ignores, a payment for a family that no longer exists", async () => {
    const res = await stripe(paid("4dd2016e-a998-46d2-9328-62a03c4d558e"));
    expect(res.status).toBe(200);
  });
});
