import { Module } from "@nestjs/common";
import { FamilyModule } from "../family/family.module";
import { CustodyController, EventController } from "./calendar.controller";
import { CustodyService } from "./custody.service";
import { EventService } from "./event.service";
import { FeedController, IcalController } from "./feed.controller";
import { FeedService } from "./feed.service";

@Module({
  imports: [FamilyModule],
  controllers: [CustodyController, EventController, FeedController, IcalController],
  providers: [CustodyService, EventService, FeedService],
})
export class CalendarModule {}
