import { Module } from "@nestjs/common";
import { FamilyModule } from "../family/family.module";
import { CustodyController, EventController } from "./calendar.controller";
import { CustodyService } from "./custody.service";
import { EventService } from "./event.service";

@Module({
  imports: [FamilyModule],
  controllers: [CustodyController, EventController],
  providers: [CustodyService, EventService],
})
export class CalendarModule {}
