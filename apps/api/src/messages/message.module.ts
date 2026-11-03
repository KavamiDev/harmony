import { Module } from "@nestjs/common";
import { FamilyModule } from "../family/family.module";
import { MessageController } from "./message.controller";
import { MessageService } from "./message.service";
import { MessageFeed } from "./message-feed";

@Module({
  imports: [FamilyModule],
  controllers: [MessageController],
  providers: [MessageService, MessageFeed],
})
export class MessageModule {}
