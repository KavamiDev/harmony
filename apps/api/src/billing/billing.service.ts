import { paymentUrl, planUpdate, type StripeEvent, verifyStripeSignature } from "@harmony/domain";
import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

/**
 * 19 EUR a year per family, through a Stripe Payment Link carrying the family id.
 * Stripe tells us about payments through the webhook; nothing else changes `paidUntil`.
 */
@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Where to pay, and where a paying parent manages or cancels (Stripe customer portal). */
  links(familyId: string) {
    return {
      paymentUrl: paymentUrl(process.env.STRIPE_PAYMENT_LINK ?? "", familyId),
      portalUrl: process.env.STRIPE_PORTAL_URL || null,
    };
  }

  async webhook(payload: Buffer | undefined, signature: string | undefined) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) throw new ServiceUnavailableException("Stripe n'est pas configuré.");
    const body = payload?.toString("utf8") ?? "";
    if (!(await verifyStripeSignature(body, signature ?? null, secret, Date.now())))
      throw new BadRequestException("Bad signature");

    const change = planUpdate(JSON.parse(body) as StripeEvent, Date.now());
    if (change.kind === "activate") {
      // The family may have been deleted since: nothing to activate, Stripe must not retry.
      await this.prisma.family.updateMany({
        where: { id: change.familyId },
        data: { paidUntil: new Date(change.paidUntil), stripeCustomerId: change.customerId },
      });
    } else if (change.kind === "renew") {
      await this.prisma.family.updateMany({
        where: { stripeCustomerId: change.customerId },
        data: { paidUntil: new Date(change.paidUntil) },
      });
    }
    this.logger.log(`stripe event: ${change.kind}`);
    return { received: true };
  }

  /**
   * A deleted family stops paying. Needs STRIPE_SECRET_KEY; without it the subscription
   * is left to the Stripe dashboard, and said so in the logs.
   */
  async cancelSubscriptions(customerId: string) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      this.logger.warn(`customer ${customerId}: no STRIPE_SECRET_KEY, cancel by hand`);
      return;
    }
    const stripe = (path: string, method = "GET") =>
      fetch(`https://api.stripe.com/v1/${path}`, {
        method,
        headers: { authorization: `Bearer ${key}` },
      }).then(async (res) => {
        if (!res.ok) throw new Error(`Stripe ${method} ${path}: ${res.status}`);
        return res.json();
      });
    const { data } = (await stripe(
      `subscriptions?customer=${encodeURIComponent(customerId)}&status=active`,
    )) as { data: { id: string }[] };
    for (const sub of data) await stripe(`subscriptions/${sub.id}`, "DELETE");
  }
}
