import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { PlatformUxService } from "./platform-ux.service.js";

@Controller("platform-ux")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class PlatformUxController {
  constructor(
    @Inject(PlatformUxService)
    private readonly platformUxService: PlatformUxService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user.id;
  }

  // ---------------- DAY 85: PROCTORING ----------------

  @Get("proctoring")
  async getProctoringOverview(@Req() req: AuthenticatedRequest) {
    return this.platformUxService.getProctoringOverview(this.getUserId(req));
  }

  @Post("proctoring/sessions")
  async startProctoringSession(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      assessmentRef?: string;
      consentGiven?: boolean;
      requireFullscreen?: boolean;
      trackFocus?: boolean;
      presetId?: string;
    },
  ) {
    return this.platformUxService.startProctoringSession(
      this.getUserId(req),
      body,
    );
  }

  @Post("proctoring/sessions/:id/events")
  async recordFocusEvent(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { type?: string; detail?: string; presetId?: string },
  ) {
    return this.platformUxService.recordFocusEvent(
      this.getUserId(req),
      id,
      body,
    );
  }

  @Post("proctoring/sessions/:id/end")
  async endProctoringSession(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return this.platformUxService.endProctoringSession(this.getUserId(req), id);
  }

  // ---------------- DAY 86: NOTIFICATIONS ----------------

  @Get("notifications")
  async getNotificationsOverview(@Req() req: AuthenticatedRequest) {
    return this.platformUxService.getNotificationsOverview(this.getUserId(req));
  }

  @Put("notifications/preferences")
  async updateNotificationPreferences(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      inAppEnabled?: boolean;
      emailEnabled?: boolean;
      pushEnabled?: boolean;
      remindersEnabled?: boolean;
    },
  ) {
    return this.platformUxService.updateNotificationPreferences(
      this.getUserId(req),
      body,
    );
  }

  @Post("notifications")
  async createNotificationOrReminder(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      channel?: string;
      category?: string;
      title?: string;
      message?: string;
      scheduledFor?: string;
    },
  ) {
    return this.platformUxService.createNotificationOrReminder(
      this.getUserId(req),
      body,
    );
  }

  @Post("notifications/:id/read")
  async markNotificationRead(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return this.platformUxService.markNotificationRead(this.getUserId(req), id);
  }

  @Post("notifications/read-all")
  async markAllNotificationsRead(@Req() req: AuthenticatedRequest) {
    return this.platformUxService.markAllNotificationsRead(this.getUserId(req));
  }

  // ---------------- DAY 87: ACCESSIBILITY + VOICE ----------------

  @Get("accessibility")
  async getAccessibilityOverview(@Req() req: AuthenticatedRequest) {
    return this.platformUxService.getAccessibilityOverview(this.getUserId(req));
  }

  @Post("accessibility/voice")
  async generateVoiceReadAloud(
    @Req() req: AuthenticatedRequest,
    @Body() body: { topic?: string; text?: string; voiceRate?: number },
  ) {
    return this.platformUxService.generateVoiceReadAloud(
      this.getUserId(req),
      body,
    );
  }

  @Post("accessibility/audit")
  async runAccessibilityAudit(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      routePath?: string;
      highContrast?: boolean;
      screenReaderMode?: boolean;
      voiceRate?: number;
      keyboardOnlyMode?: boolean;
    },
  ) {
    return this.platformUxService.runAccessibilityAudit(
      this.getUserId(req),
      body,
    );
  }
}
