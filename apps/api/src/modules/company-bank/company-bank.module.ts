import { Module } from "@nestjs/common";
import { CommonModule } from "../../common/common.module.js";
import { DatabaseModule } from "../../database/database.module.js";
import { CompanyBankController } from "./company-bank.controller.js";
import { CompanyBankService } from "./company-bank.service.js";

@Module({
  imports: [CommonModule, DatabaseModule],
  controllers: [CompanyBankController],
  providers: [CompanyBankService],
  exports: [CompanyBankService],
})
export class CompanyBankModule {}
