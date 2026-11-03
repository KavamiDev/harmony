import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from "@nestjs/authentication";
import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export interface AuthUser {
  id: string;
  email: string;
}

/** Turns the session cookie into the signed-in user. */
@Injectable()
export class SessionUserProvider extends SessionCookieProvider<AuthUser> {
  constructor(
    private readonly prisma: PrismaService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected validate(session: SessionRecord) {
    return this.prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, email: true },
    });
  }
}
