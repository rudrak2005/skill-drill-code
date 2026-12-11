import { Module } from "@nestjs/common";

import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";

import { ProblemsController } from "./problems.controller.js";
import { ProblemAdminController } from "./problem-admin.controller.js";
import { PublicProblemsController } from "./public-problems.controller.js";
import { CodeExecutionController } from "./code-execution.controller.js";
import { ProblemProgressController } from "./problem-progress.controller.js";
import { GamificationController } from "./gamification.controller.js";
import { ExecutionRateLimitGuard } from "./execution-rate-limit.guard.js";
import { ProblemsService } from "./problems.service.js";
import { ProblemPublishingService } from "./problem-publishing.service.js";
import { PublicProblemsService } from "./public-problems.service.js";
import { CodeExecutionService } from "./code-execution.service.js";
import { ProblemProgressService } from "./problem-progress.service.js";
import { GamificationService } from "./gamification.service.js";
import { ExecutionJobsController } from "./execution-jobs.controller.js";
import { ContestsController } from "../contests/contests.controller.js";
import { ContestsService } from "../contests/contests.service.js";
import { ContestLeaderboardRedisService } from "../contests/contest-leaderboard-redis.service.js";
import { PermissionsGuard } from "../../common/guards/permissions.guard.js";
import { ExecutionJobsService } from "./execution-jobs.service.js";
import { ExecutionQueueService } from "./execution-queue.service.js";
import { DailyChallengeController } from "./daily-challenge.controller.js";
import { DailyChallengeService } from "./daily-challenge.service.js";

@Module({
  controllers: [
    ProblemsController,
    ProblemAdminController,
    PublicProblemsController,
    CodeExecutionController,
    ProblemProgressController,
    GamificationController,
    ExecutionJobsController,
    ContestsController,
    DailyChallengeController,
  ],
  providers: [
    ProblemsService,
    ProblemPublishingService,
    PublicProblemsService,
    CodeExecutionService,
    ProblemProgressService,
    GamificationService,
    AuthenticationGuard,
    AuthOriginGuard,
    ExecutionRateLimitGuard,
    ExecutionJobsService,
    ContestLeaderboardRedisService,
    ContestsService,
    PermissionsGuard,
    ExecutionQueueService,
    DailyChallengeService,
    ContestLeaderboardRedisService,
  ],
  exports: [
    ProblemsService,
    PublicProblemsService,
    CodeExecutionService,
    ProblemProgressService,
    ExecutionQueueService,
    DailyChallengeService,
    ContestLeaderboardRedisService,
  ],
})
export class ProblemsModule {}
