import { Module } from "@nestjs/common";
import { APP_GUARD, Reflector } from "@nestjs/core";
import {
  ThrottlerGuard,
  ThrottlerModule,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
  getOptionsToken,
  getStorageToken,
} from "@nestjs/throttler";

import { CommonModule } from "./common/common.module.js";
import { AuthenticationGuard } from "./common/guards/authentication.guard.js";
import { DatabaseModule } from "./database/database.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { HealthModule } from "./modules/health/health.module.js";
import { OnboardingModule } from "./modules/onboarding/onboarding.module.js";
import { ProblemsModule } from "./modules/problems/problems.module.js";
import { AiGatewayModule } from "./modules/ai-gateway/ai-gateway.module.js";
import { SkillsModule } from "./modules/skills/skills.module.js";
import { RecommendationsModule } from "./modules/recommendations/recommendations.module.js";
import { RoadmapModule } from "./modules/roadmap/roadmap.module.js";
import { SqlWorkspaceModule } from "./modules/sql-workspace/sql-workspace.module.js";
import { DbmsModule } from "./modules/dbms/dbms.module.js";
import { OopModule } from "./modules/oop/oop.module.js";
import { AssessmentsModule } from "./modules/assessments/assessments.module.js";
import { PassportModule } from "./modules/passport/passport.module.js";
import { SystemDesignModule } from "./modules/system-design/system-design.module.js";
import { InterviewModule } from "./modules/interview/interview.module.js";
import { ProjectsModule } from "./modules/projects/projects.module.js";
import { PlaybackModule } from "./modules/playback/playback.module.js";
import { WorkspaceModule } from "./modules/workspace/workspace.module.js";
import { CollaborationModule } from "./modules/collaboration/collaboration.module.js";
import { CommunityModule } from "./modules/community/community.module.js";
import { SocialGamificationModule } from "./modules/social-gamification/social-gamification.module.js";
import { CareerModule } from "./modules/career/career.module.js";
import { RecruiterModule } from "./modules/recruiter/recruiter.module.js";
import { BillingModule } from "./modules/billing/billing.module.js";
import { IntegrityModule } from "./modules/integrity/integrity.module.js";
import { PlatformUxModule } from "./modules/platform-ux/platform-ux.module.js";
import { HardeningModule } from "./modules/hardening/hardening.module.js";
import { ProfileModule } from "./modules/profile/profile.module.js";
import { SettingsModule } from "./modules/settings/settings.module.js";
import { BookmarksModule } from "./modules/bookmarks/bookmarks.module.js";
import { CommunityHubModule } from "./modules/community-hub/community-hub.module.js";
import { AdminModule } from "./modules/admin/admin.module.js";
import { EngineeringModule } from "./modules/engineering/engineering.module.js";
import { CompanyBankModule } from "./modules/company-bank/company-bank.module.js";
import { SimulationArenaModule } from "./modules/simulation-arena/simulation-arena.module.js";
import { QuestionGenerationModule } from "./modules/question-generation/question-generation.module.js";
import { VideoModule } from "./modules/video/video.module.js";
import { ExecutionApiModule } from "./modules/execution/execution-api.module.js";

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: "default",
        ttl: 60_000,
        limit: 120,
      },
    ]),
    CommonModule,
    DatabaseModule,
    AuthModule,
    HealthModule,
    OnboardingModule,
    ProblemsModule,
    AiGatewayModule,
    SkillsModule,
    RecommendationsModule,
    RoadmapModule,
    SqlWorkspaceModule,
    DbmsModule,
    OopModule,
    AssessmentsModule,
    PassportModule,
    SystemDesignModule,
    InterviewModule,
    ProjectsModule,
    PlaybackModule,
    WorkspaceModule,
    CollaborationModule,
    CommunityModule,
    SocialGamificationModule,
    CareerModule,
    RecruiterModule,
    BillingModule,
    IntegrityModule,
    PlatformUxModule,
    HardeningModule,
    ProfileModule,
    SettingsModule,
    BookmarksModule,
    CommunityHubModule,
    AdminModule,
    EngineeringModule,
    CompanyBankModule,
    SimulationArenaModule,
    QuestionGenerationModule,
    VideoModule,
    ExecutionApiModule,
  ],
  providers: [
    Reflector,
    {
      provide: APP_GUARD,
      inject: [getOptionsToken(), getStorageToken(), Reflector],
      useFactory: (
        options: ThrottlerModuleOptions,
        storageService: ThrottlerStorage,
        reflector: Reflector,
      ) => new ThrottlerGuard(options, storageService, reflector),
    },
    {
      provide: APP_GUARD,
      useClass: AuthenticationGuard,
    },
  ],
})
export class AppModule {}
