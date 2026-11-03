import { Injectable } from "@nestjs/common";
import { authorize, authorizeCreate } from "../family/ability";
import type { MemberContext } from "../family/member.service";
import { PrismaService } from "../prisma/prisma.service";
import type { EventDto, EventRangeDto } from "./calendar.schemas";

/** Appointments shared by both parents. All-day ones are sent at noon UTC by the web app. */
@Injectable()
export class EventService {
  constructor(private readonly prisma: PrismaService) {}

  list(member: MemberContext, range: EventRangeDto) {
    return this.prisma.event.findMany({
      where: {
        familyId: member.familyId,
        startsAt: { gte: new Date(range.from), lt: new Date(range.to) },
      },
      orderBy: { startsAt: "asc" },
    });
  }

  create(member: MemberContext, dto: EventDto) {
    authorizeCreate(member.ability, "Event");
    return this.prisma.event.create({
      data: { ...dto, familyId: member.familyId, createdBy: member.userId },
    });
  }

  async remove(member: MemberContext, id: string) {
    const event = await this.prisma.event.findUnique({ where: { id } });
    authorize(member.ability, "delete", "Event", event);
    await this.prisma.event.delete({ where: { id } });
  }
}
