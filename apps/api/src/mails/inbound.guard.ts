import { createHash, timingSafeEqual } from "node:crypto";
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Lets only the mail-in Worker through: `Authorization: Bearer <MAIL_IN_SECRET>`.
 * Without a configured secret, nobody gets in.
 */
@Injectable()
export class InboundGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const secret = process.env.MAIL_IN_SECRET;
    const header =
      context.switchToHttp().getRequest<{ headers: { authorization?: string } }>().headers
        .authorization ?? "";
    const given = header.replace(/^Bearer /, "");
    // Comparing digests keeps the time constant whatever the lengths.
    if (!secret || !timingSafeEqual(digest(given), digest(secret)))
      throw new UnauthorizedException();
    return true;
  }
}
