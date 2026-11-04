import { Module } from "@nestjs/common";
import { FamilyModule } from "../family/family.module";
import { DocumentController } from "./document.controller";
import { DocumentService } from "./document.service";

@Module({
  imports: [FamilyModule],
  controllers: [DocumentController],
  providers: [DocumentService],
})
export class DocumentModule {}
