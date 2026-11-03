import { CurrentUser } from "@nestjs/authentication";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import type { AuthUser } from "../auth/session-user.provider";
import { bodyOf } from "../common/body-of";
import { ZodPipe } from "../common/zod.pipe";
import { MemberService } from "../family/member.service";
import {
  type ChangeDto,
  changeSchema,
  type DayRangeDto,
  dayRangeSchema,
  type EventDto,
  type EventRangeDto,
  eventRangeSchema,
  eventSchema,
} from "./calendar.schemas";
import { CustodyService } from "./custody.service";
import { EventService } from "./event.service";

const id = new ParseUUIDPipe();

@Controller("custody")
export class CustodyController {
  constructor(
    private readonly members: MemberService,
    private readonly custody: CustodyService,
  ) {}

  @Get()
  async days(
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(dayRangeSchema)) range: DayRangeDto,
  ) {
    return this.custody.days(await this.members.context(user.id), range);
  }

  @Get("changes")
  async list(@CurrentUser() user: AuthUser) {
    return this.custody.list(await this.members.context(user.id));
  }

  @Post("changes")
  @ApiBody(bodyOf(changeSchema))
  async propose(@CurrentUser() user: AuthUser, @Body(new ZodPipe(changeSchema)) body: ChangeDto) {
    return this.custody.propose(await this.members.context(user.id), body);
  }

  @Post("changes/:id/accept")
  @HttpCode(200)
  async accept(@CurrentUser() user: AuthUser, @Param("id", id) changeId: string) {
    return this.custody.answer(await this.members.context(user.id), changeId, true);
  }

  @Post("changes/:id/decline")
  @HttpCode(200)
  async decline(@CurrentUser() user: AuthUser, @Param("id", id) changeId: string) {
    return this.custody.answer(await this.members.context(user.id), changeId, false);
  }

  @Post("changes/:id/cancel")
  @HttpCode(200)
  async cancel(@CurrentUser() user: AuthUser, @Param("id", id) changeId: string) {
    return this.custody.cancel(await this.members.context(user.id), changeId);
  }
}

@Controller("events")
export class EventController {
  constructor(
    private readonly members: MemberService,
    private readonly events: EventService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(eventRangeSchema)) range: EventRangeDto,
  ) {
    return this.events.list(await this.members.context(user.id), range);
  }

  @Post()
  @ApiBody(bodyOf(eventSchema))
  async create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(eventSchema)) body: EventDto) {
    return this.events.create(await this.members.context(user.id), body);
  }

  @Delete(":id")
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param("id", id) eventId: string) {
    await this.events.remove(await this.members.context(user.id), eventId);
  }
}
