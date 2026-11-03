import { Module } from "@nestjs/common";
import { FamilyModule } from "../family/family.module";
import { InboundController, MailController } from "./mail.controller";
import { MailService } from "./mail.service";

@Module({
  imports: [FamilyModule],
  controllers: [InboundController, MailController],
  providers: [MailService],
})
export class ChildMailModule {}
