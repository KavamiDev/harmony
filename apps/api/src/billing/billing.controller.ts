import { Public } from "@nestjs/authentication";
import { Controller, Headers, HttpCode, Post, Req } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import { BillingService } from "./billing.service";

/** Stripe calls this; the signature is the only key, checked on the exact bytes sent. */
@Controller("stripe")
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Public()
  @SkipThrottle()
  @Post("webhook")
  @HttpCode(200)
  webhook(@Req() req: { rawBody?: Buffer }, @Headers("stripe-signature") signature?: string) {
    return this.billing.webhook(req.rawBody, signature);
  }
}
