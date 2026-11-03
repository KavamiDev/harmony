import { Module } from "@nestjs/common";
import { FamilyController, InviteController } from "./family.controller";
import { FamilyService } from "./family.service";
import { MemberService } from "./member.service";

@Module({
  controllers: [FamilyController, InviteController],
  providers: [FamilyService, MemberService],
  exports: [MemberService],
})
export class FamilyModule {}
