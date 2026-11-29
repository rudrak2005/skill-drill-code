import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  SetMetadata,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { Transform } from "class-transformer";
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import type { Request, Response } from "express";
import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { setSessionCookie } from "../auth/session-cookie.js";
import { ADMIN_ROLES_KEY, AdminRolesGuard } from "./admin.guard.js";
import { AdminService } from "./admin.service.js";

class AdminLoginDto {
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().normalize("NFC").toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  mfaCode?: string;
}

const RequireAdminRoles = (...roles: string[]) =>
  SetMetadata(ADMIN_ROLES_KEY, roles);

@Controller("admin")
export class AdminController {
  constructor(
    @Inject(AdminService)
    private readonly adminService: AdminService,
  ) {}

  @Post("auth/login")
  @Public()
  @UseGuards(AuthOriginGuard)
  @Throttle({ default: { limit: 5, ttl: 15 * 60 * 1000 } })
  async adminLogin(
    @Body() body: AdminLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.adminService.adminLogin({
      email: body?.email,
      password: body?.password,
      mfaCode: body?.mfaCode,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    setSessionCookie(res, {
      rawToken: result.rawToken,
      expiresAt: result.expiresAt,
    });

    return { user: result.user };
  }

  @Get("overview")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  getOverview() {
    return this.adminService.getOverviewDashboard();
  }

  @Get("users")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN", "MODERATOR")
  listUsers(
    @Req() req: AuthenticatedRequest,
    @Query("search") search?: string,
    @Query("role") role?: string,
    @Query("status") status?: string,
    @Query("verified") verified?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.adminService.listUsers(req.user!.roles, {
      search,
      role,
      status,
      verified,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Get("users/:id")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN")
  getUserDetail(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.adminService.getUserDetail(req.user!.id, req.user!.roles, id);
  }

  @Post("users/:id/action")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN")
  performUserAction(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { action?: string; reason?: string },
  ) {
    return this.adminService.performUserAction(req.user!.id, id, body ?? {});
  }

  @Post("users/:id/roles")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN")
  updateUserRole(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { roleCode?: string; assign?: boolean; reason?: string },
  ) {
    return this.adminService.updateUserRole(
      req.user!.id,
      req.user!.roles,
      id,
      body ?? {},
    );
  }

  @Get("submissions")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN", "REVIEWER")
  listSubmissions(
    @Query("verdict") verdict?: string,
    @Query("page") page?: string,
  ) {
    return this.adminService.listSubmissions({
      verdict,
      page: page ? Number(page) : 1,
    });
  }

  @Post("submissions/:id/rejudge")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN", "REVIEWER")
  rejudgeSubmission(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.adminService.rejudgeSubmission(req.user!.id, id);
  }

  @Get("moderation/reports")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN", "MODERATOR")
  listReports(@Query("status") status?: string) {
    return this.adminService.listModerationReports(status);
  }

  @Post("moderation/reports/:id")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN", "MODERATOR")
  resolveReport(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { action?: "DISMISSED" | "HIDE_CONTENT" },
  ) {
    return this.adminService.resolveModerationReport(
      req.user!.id,
      id,
      body?.action === "HIDE_CONTENT" ? "HIDE_CONTENT" : "DISMISSED",
    );
  }

  @Get("ai-monitoring")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN", "REVIEWER")
  getAiMonitoring() {
    return this.adminService.getAiMonitoring();
  }

  @Get("test-suites")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN", "REVIEWER", "PROBLEM_SETTER")
  getTestSuitesOverview() {
    return this.adminService.getTestSuitesOverview();
  }

  @Get("problem-reviews")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN", "REVIEWER", "PROBLEM_SETTER")
  getProblemReviewsOverview(@Query("reviewStatus") reviewStatus?: string) {
    return this.adminService.getProblemReviewsOverview(reviewStatus);
  }

  @Get("problems")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN", "REVIEWER", "PROBLEM_SETTER")
  listAdminProblems(
    @Query("search") search?: string,
    @Query("difficulty") difficulty?: string,
    @Query("status") status?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.adminService.listAdminProblems({
      search,
      difficulty,
      status,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Get("problems/:id")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN", "REVIEWER", "PROBLEM_SETTER")
  getAdminProblemDetail(@Param("id") id: string) {
    return this.adminService.getAdminProblemDetail(id);
  }

  @Get("roles")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN")
  listRoles() {
    return this.adminService.listRolesAndPermissions();
  }

  @Post("roles/seed")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("SUPER_ADMIN")
  seedRoles() {
    return this.adminService.ensureRbacCatalog(true);
  }

  @Get("announcements")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN")
  listAnnouncements() {
    return this.adminService.listAnnouncements();
  }

  @Post("announcements")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN")
  createAnnouncement(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: { title?: string; content?: string; audience?: string; status?: string },
  ) {
    return this.adminService.createAnnouncement(req.user!.id, body ?? {});
  }

  @Get("settings")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN")
  getPlatformSettings() {
    return this.adminService.getPlatformSettings();
  }

  @Patch("settings")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("SUPER_ADMIN")
  updatePlatformSettings(
    @Req() req: AuthenticatedRequest,
    @Body() body: Record<string, unknown>,
  ) {
    return this.adminService.updatePlatformSettings(
      req.user!.id,
      req.user!.roles,
      body ?? {},
    );
  }

  @Get("audit-logs")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN")
  listAuditLogs(@Query("limit") limit?: string) {
    return this.adminService.listAuditLogs(limit ? Number(limit) : 50);
  }

  @Get("security")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("ADMIN", "SUPER_ADMIN")
  getSecurityOverview() {
    return this.adminService.getSecurityOverview();
  }

  @Post("accounts/provision")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("SUPER_ADMIN")
  provisionAdmin(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      email?: string;
      displayName?: string;
      password?: string;
      roleCode?: string;
    },
  ) {
    return this.adminService.provisionAdminAccount(
      req.user!.id,
      req.user!.roles,
      body ?? {},
    );
  }

  @Patch("accounts/:id/email")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("SUPER_ADMIN")
  updateAdminEmail(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { email?: string },
  ) {
    return this.adminService.updateAccountEmail(
      req.user!.id,
      req.user!.roles,
      id,
      body?.email,
    );
  }

  @Post("roles/:roleCode/permissions")
  @UseGuards(AuthOriginGuard, AuthenticationGuard, AdminRolesGuard)
  @RequireAdminRoles("SUPER_ADMIN")
  toggleRolePermission(
    @Req() req: AuthenticatedRequest,
    @Param("roleCode") roleCode: string,
    @Body() body: { permissionCode?: string; grant?: boolean },
  ) {
    return this.adminService.toggleRolePermission(
      req.user!.id,
      req.user!.roles,
      roleCode,
      body?.permissionCode ?? "",
      body?.grant !== false,
    );
  }
}
