import { Module } from "@nestjs/common";
import { RecruiterController } from "./recruiter.controller.js";
import { RecruiterService } from "./recruiter.service.js";

@Module({
  controllers: [RecruiterController],
  providers: [RecruiterService],
  exports: [RecruiterService],
})
export class RecruiterModule {}
