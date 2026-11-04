import { CurrentUser, Public } from "@nestjs/authentication";
import { Controller, Delete, Get, Header, HttpCode, Param, Post } from "@nestjs/common";
import type { AuthUser } from "../auth/session-user.provider";
import { MemberService } from "../family/member.service";
import { FeedService } from "./feed.service";

/** The signed-in parent's calendar link. Reading the calendar is allowed when read-only. */
@Controller("calendar-feed")
export class FeedController {
  constructor(
    private readonly members: MemberService,
    private readonly feeds: FeedService,
  ) {}

  @Get()
  async status(@CurrentUser() user: AuthUser) {
    return this.feeds.status(await this.members.context(user.id));
  }

  @Post()
  async renew(@CurrentUser() user: AuthUser) {
    return this.feeds.renew(await this.members.context(user.id));
  }

  @Delete()
  @HttpCode(204)
  async revoke(@CurrentUser() user: AuthUser) {
    await this.feeds.revoke(await this.members.context(user.id));
  }
}

/** What calendar apps fetch, every few hours, without a session. */
@Controller("ical")
export class IcalController {
  constructor(private readonly feeds: FeedService) {}

  @Public()
  @Get(":file")
  @Header("Content-Type", "text/calendar; charset=utf-8")
  @Header("Cache-Control", "private, max-age=900")
  ics(@Param("file") file: string) {
    return this.feeds.ics(file.replace(/\.ics$/, ""));
  }
}
