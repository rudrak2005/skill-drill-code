import { Module } from "@nestjs/common";
import { CommunityHubController } from "./community-hub.controller.js";
import { CommunityHubService } from "./community-hub.service.js";

@Module({
  controllers: [CommunityHubController],
  providers: [CommunityHubService],
  exports: [CommunityHubService],
})
export class CommunityHubModule {}
