import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { SettingsService } from "./settings.service.js";

@Controller("settings")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class SettingsController {
  constructor(
    @Inject(SettingsService)
    private readonly settingsService: SettingsService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("Authentication required.");
    }
    return req.user.id;
  }

  private getSessionCookie(req: AuthenticatedRequest): string | undefined {
    const cookies = req.cookies as Record<string, string> | undefined;
    return cookies?.algoarena_session ?? cookies?.session_token ?? undefined;
  }

  @Get()
  getSettings(@Req() req: AuthenticatedRequest) {
    return this.settingsService.getSettings(
      this.getUserId(req),
      this.getSessionCookie(req),
    );
  }

  @Patch("account")
  updateAccount(
    @Req() req: AuthenticatedRequest,
    @Body() body: Record<string, string | undefined>,
  ) {
    return this.settingsService.updateAccount(this.getUserId(req), body ?? {});
  }

  @Patch("appearance")
  updateAppearance(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: { themeMode?: string; reducedMotion?: boolean; uiDensity?: string },
  ) {
    return this.settingsService.updateAppearance(this.getUserId(req), body ?? {});
  }

  @Patch("notifications")
  updateNotifications(
    @Req() req: AuthenticatedRequest,
    @Body() body: Record<string, boolean | undefined>,
  ) {
    return this.settingsService.updateNotifications(
      this.getUserId(req),
      body ?? {},
    );
  }

  @Patch("privacy")
  updatePrivacy(
    @Req() req: AuthenticatedRequest,
    @Body() body: Record<string, boolean | undefined>,
  ) {
    return this.settingsService.updatePrivacy(this.getUserId(req), body ?? {});
  }

  @Patch("coding")
  updateCodingPreferences(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      preferredLanguage?: string;
      defaultEditorLanguage?: string;
      preferredDifficulty?: string;
      preferredTopics?: string[];
      dailyGoalMinutes?: number;
      weeklyProblemTarget?: number;
      practiceMode?: string;
    },
  ) {
    return this.settingsService.updateCodingPreferences(
      this.getUserId(req),
      body ?? {},
    );
  }

  @Post("security/password")
  changePassword(
    @Req() req: AuthenticatedRequest,
    @Body() body: { currentPassword?: string; newPassword?: string },
  ) {
    return this.settingsService.changePassword(this.getUserId(req), body ?? {});
  }

  @Post("security/sessions/:id/revoke")
  revokeSession(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.settingsService.revokeSession(this.getUserId(req), id);
  }

  @Post("security/logout-others")
  logoutOtherSessions(@Req() req: AuthenticatedRequest) {
    return this.settingsService.logoutOtherSessions(
      this.getUserId(req),
      this.getSessionCookie(req),
    );
  }

  @Get("data-export")
  exportData(@Req() req: AuthenticatedRequest) {
    return this.settingsService.exportPersonalData(this.getUserId(req));
  }

  @Post("account/deactivate")
  deactivateAccount(
    @Req() req: AuthenticatedRequest,
    @Body() body: { password?: string; confirmation?: string },
  ) {
    return this.settingsService.deactivateAccount(
      this.getUserId(req),
      body ?? {},
    );
  }

  @Post("account/delete")
  deleteAccount(
    @Req() req: AuthenticatedRequest,
    @Body() body: { password?: string; confirmation?: string },
  ) {
    return this.settingsService.deleteAccount(this.getUserId(req), body ?? {});
  }
}
