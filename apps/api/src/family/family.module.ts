import { Module } from "@nestjs/common";
import { FamilyController, InviteController } from "./family.controller";
import { FamilyService } from "./family.service";

@Module({
  controllers: [FamilyController, InviteController],
  providers: [FamilyService],
})
export class FamilyModule {}
