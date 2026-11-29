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
import { WorkspaceService } from "./workspace.service.js";
import type { WorkspaceFile } from "./workspace.utils.js";
import type { WorkspaceEnvVar } from "./workspace-devtools.utils.js";

@Controller("workspaces")
@UseGuards(AuthenticationGuard, AuthOriginGuard)
export class WorkspaceController {
  constructor(
    @Inject(WorkspaceService) private readonly workspaceService: WorkspaceService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user.id;
  }

  @Get()
  async list(@Req() req: AuthenticatedRequest) {
    return this.workspaceService.listWorkspaces(this.getUserId(req));
  }

  @Post()
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() body: { name?: string; template?: string },
  ) {
    return this.workspaceService.createWorkspace(this.getUserId(req), body ?? {});
  }

  @Get(":id")
  async getOne(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.workspaceService.getWorkspace(id, this.getUserId(req));
  }

  @Put(":id/files")
  async saveFiles(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { files: WorkspaceFile[]; activeFilePath?: string },
  ) {
    return this.workspaceService.saveFiles(id, this.getUserId(req), body);
  }

  @Post(":id/run")
  async runBuild(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { entryFile?: string; files?: WorkspaceFile[] },
  ) {
    return this.workspaceService.runBuild(id, this.getUserId(req), body ?? {});
  }

  @Post(":id/terminal")
  async runTerminal(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { command: string },
  ) {
    return this.workspaceService.runTerminal(
      id,
      this.getUserId(req),
      body?.command ?? "",
    );
  }

  @Post(":id/packages")
  async managePackage(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { name: string; version?: string; action?: "install" | "remove" },
  ) {
    return this.workspaceService.installPackage(id, this.getUserId(req), body);
  }

  @Put(":id/env")
  async saveEnv(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { envVars: WorkspaceEnvVar[] },
  ) {
    return this.workspaceService.saveEnvVars(
      id,
      this.getUserId(req),
      body?.envVars ?? [],
    );
  }

  @Post(":id/git/commit")
  async commitGit(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { message: string },
  ) {
    return this.workspaceService.commitGitChanges(
      id,
      this.getUserId(req),
      body?.message ?? "",
    );
  }

  @Get(":id/export")
  async exportBundle(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.workspaceService.exportWorkspace(id, this.getUserId(req));
  }

  @Post(":id/import")
  async importBundle(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { files: WorkspaceFile[]; envVars?: WorkspaceEnvVar[]; activeFilePath?: string },
  ) {
    return this.workspaceService.importWorkspaceFiles(id, this.getUserId(req), body);
  }

  @Post(":id/api-test")
  async apiTest(
    @Body()
    body: {
      method: string;
      url: string;
      headers?: Record<string, string>;
      body?: string;
    },
  ) {
    return this.workspaceService.testApiEndpoint(body);
  }

  @Get(":id/snapshots")
  async listSnapshots(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.workspaceService.listSnapshots(id, this.getUserId(req));
  }

  @Post(":id/snapshots")
  async createSnapshot(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { label?: string },
  ) {
    return this.workspaceService.createSnapshot(id, this.getUserId(req), body?.label);
  }

  @Post(":id/snapshots/:snapshotId/restore")
  async restoreSnapshot(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Param("snapshotId") snapshotId: string,
  ) {
    return this.workspaceService.restoreSnapshot(
      id,
      snapshotId,
      this.getUserId(req),
    );
  }

  @Put(":id/permissions")
  async updatePermissions(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body()
    body: {
      visibility?: string;
      collaborators?: Array<{ email: string; role: "VIEWER" | "EDITOR" }>;
    },
  ) {
    return this.workspaceService.updatePermissions(id, this.getUserId(req), body ?? {});
  }
}
