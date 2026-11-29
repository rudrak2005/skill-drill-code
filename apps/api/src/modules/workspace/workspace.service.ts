import { Injectable, NotFoundException } from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import {
  BROWSER_WORKSPACE_VERSION,
  WORKSPACE_TEMPLATES,
  executeTerminalCommand,
  executeWorkspaceBuildAndRun,
  type WorkspaceFile,
  type WorkspaceTerminalEntry,
} from "./workspace.utils.js";
import {
  WORKSPACE_DEVTOOLS_VERSION,
  createWorkspaceCommit,
  executeApiTesterRequest,
  installWorkspacePackage,
  removeWorkspacePackage,
  type WorkspaceEnvVar,
  type WorkspaceGitCommit,
} from "./workspace-devtools.utils.js";

@Injectable()
export class WorkspaceService {
  private readonly prisma = getPrismaClient();

  async listWorkspaces(userId: string) {
    const workspaces = await this.prisma.browserWorkspace.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        template: true,
        lastBuildStatus: true,
        activeFilePath: true,
        updatedAt: true,
      },
    });

    return {
      version: BROWSER_WORKSPACE_VERSION,
      templates: WORKSPACE_TEMPLATES.map((t) => ({
        key: t.key,
        label: t.label,
      })),
      workspaces,
    };
  }

  async createWorkspace(
    userId: string,
    input: { name?: string; template?: string },
  ) {
    const tpl =
      WORKSPACE_TEMPLATES.find((t) => t.key === input.template) ??
      WORKSPACE_TEMPLATES[0];
    const name = input.name?.trim() || tpl.label;

    const workspace = await this.prisma.browserWorkspace.create({
      data: {
        userId,
        name,
        template: tpl.key,
        filesJson: tpl.files as any,
        activeFilePath: tpl.activeFilePath,
        runtimeLogsJson: [] as any,
        lastBuildStatus: "IDLE",
        previewHtml: null,
        terminalHistoryJson: [] as any,
      },
    });

    return {
      version: BROWSER_WORKSPACE_VERSION,
      workspace,
    };
  }

  async getWorkspace(id: string, userId: string) {
    const workspace = await this.prisma.browserWorkspace.findFirst({
      where: { id, userId },
    });
    if (!workspace) {
      throw new NotFoundException(`Workspace "${id}" not found.`);
    }
    return {
      version: BROWSER_WORKSPACE_VERSION,
      workspace,
    };
  }

  async saveFiles(
    id: string,
    userId: string,
    input: { files: WorkspaceFile[]; activeFilePath?: string },
  ) {
    const { workspace } = await this.getWorkspace(id, userId);
    const updated = await this.prisma.browserWorkspace.update({
      where: { id: workspace.id },
      data: {
        filesJson: input.files as any,
        ...(input.activeFilePath ? { activeFilePath: input.activeFilePath } : {}),
      },
    });
    return {
      version: BROWSER_WORKSPACE_VERSION,
      workspace: updated,
    };
  }

  async runBuild(
    id: string,
    userId: string,
    input: { entryFile?: string; files?: WorkspaceFile[] },
  ) {
    const { workspace } = await this.getWorkspace(id, userId);
    const files =
      Array.isArray(input.files) && input.files.length > 0
        ? input.files
        : ((workspace.filesJson as unknown as WorkspaceFile[]) ?? []);

    const result = executeWorkspaceBuildAndRun(
      files,
      input.entryFile ?? workspace.activeFilePath,
    );

    const updated = await this.prisma.browserWorkspace.update({
      where: { id: workspace.id },
      data: {
        filesJson: files as any,
        runtimeLogsJson: result.logs as any,
        lastBuildStatus: result.status,
        previewHtml: result.previewHtml,
      },
    });

    return {
      version: BROWSER_WORKSPACE_VERSION,
      result,
      workspace: updated,
    };
  }

  async runTerminal(id: string, userId: string, command: string) {
    const { workspace } = await this.getWorkspace(id, userId);
    const files = (workspace.filesJson as unknown as WorkspaceFile[]) ?? [];
    const history =
      (workspace.terminalHistoryJson as unknown as WorkspaceTerminalEntry[]) ?? [];

    const execRes = executeTerminalCommand(files, command);
    const entry: WorkspaceTerminalEntry = {
      id: `term-${Date.now()}`,
      command,
      output: execRes.output,
      exitCode: execRes.exitCode,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...history.slice(-24), entry];

    const updated = await this.prisma.browserWorkspace.update({
      where: { id: workspace.id },
      data: {
        terminalHistoryJson: nextHistory as any,
      },
    });

    return {
      version: BROWSER_WORKSPACE_VERSION,
      entry,
      workspace: updated,
    };
  }

  // Day 68: Developer Tools
  async installPackage(
    id: string,
    userId: string,
    input: { name: string; version?: string; action?: "install" | "remove" },
  ) {
    const { workspace } = await this.getWorkspace(id, userId);
    const files = (workspace.filesJson as unknown as WorkspaceFile[]) ?? [];
    const result =
      input.action === "remove"
        ? removeWorkspacePackage(files, input.name)
        : installWorkspacePackage(files, input.name, input.version);

    const updated = await this.prisma.browserWorkspace.update({
      where: { id: workspace.id },
      data: { filesJson: result.files as any },
    });
    return {
      version: WORKSPACE_DEVTOOLS_VERSION,
      dependencies: result.dependencies,
      workspace: updated,
    };
  }

  async saveEnvVars(id: string, userId: string, envVars: WorkspaceEnvVar[]) {
    const { workspace } = await this.getWorkspace(id, userId);
    const cleanVars = (Array.isArray(envVars) ? envVars : [])
      .filter((v) => v.key?.trim())
      .map((v) => ({
        key: v.key.trim(),
        value: v.value ?? "",
        isSecret: Boolean(v.isSecret),
      }));

    const updated = await this.prisma.browserWorkspace.update({
      where: { id: workspace.id },
      data: { envVarsJson: cleanVars as any },
    });
    return {
      version: WORKSPACE_DEVTOOLS_VERSION,
      envVars: cleanVars,
      workspace: updated,
    };
  }

  async commitGitChanges(id: string, userId: string, message: string) {
    const { workspace } = await this.getWorkspace(id, userId);
    const files = (workspace.filesJson as unknown as WorkspaceFile[]) ?? [];
    const history =
      (workspace.gitHistoryJson as unknown as WorkspaceGitCommit[]) ?? [];
    const nextHistory = createWorkspaceCommit(files, history, message);

    const updated = await this.prisma.browserWorkspace.update({
      where: { id: workspace.id },
      data: { gitHistoryJson: nextHistory as any },
    });
    return {
      version: WORKSPACE_DEVTOOLS_VERSION,
      commit: nextHistory[0],
      gitHistory: nextHistory,
      workspace: updated,
    };
  }

  async exportWorkspace(id: string, userId: string) {
    const { workspace } = await this.getWorkspace(id, userId);
    return {
      version: WORKSPACE_DEVTOOLS_VERSION,
      bundle: {
        name: workspace.name,
        template: workspace.template,
        activeFilePath: workspace.activeFilePath,
        files: workspace.filesJson,
        envVars: workspace.envVarsJson ?? [],
        exportedAt: new Date().toISOString(),
      },
    };
  }

  async importWorkspaceFiles(
    id: string,
    userId: string,
    bundle: { files: WorkspaceFile[]; envVars?: WorkspaceEnvVar[]; activeFilePath?: string },
  ) {
    const { workspace } = await this.getWorkspace(id, userId);
    const updated = await this.prisma.browserWorkspace.update({
      where: { id: workspace.id },
      data: {
        filesJson: (bundle.files ?? []) as any,
        ...(bundle.activeFilePath ? { activeFilePath: bundle.activeFilePath } : {}),
        ...(Array.isArray(bundle.envVars) ? { envVarsJson: bundle.envVars as any } : {}),
      },
    });
    return {
      version: WORKSPACE_DEVTOOLS_VERSION,
      workspace: updated,
    };
  }

  async testApiEndpoint(input: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: string;
  }) {
    const response = await executeApiTesterRequest(input);
    return {
      version: WORKSPACE_DEVTOOLS_VERSION,
      response,
    };
  }

  // Day 69: Persistent Workspace (Snapshots, Restore & Permissions)
  async listSnapshots(id: string, userId: string) {
    const { workspace } = await this.getWorkspace(id, userId);
    const snapshots = await this.prisma.workspaceSnapshot.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        label: true,
        activeFilePath: true,
        createdAt: true,
      },
    });
    return {
      version: "day69-persistent-workspace-v1",
      snapshots,
    };
  }

  async createSnapshot(id: string, userId: string, label?: string) {
    const { workspace } = await this.getWorkspace(id, userId);
    const cleanLabel =
      label?.trim() || `Snapshot ${new Date().toLocaleTimeString()}`;

    const snapshot = await this.prisma.workspaceSnapshot.create({
      data: {
        workspaceId: workspace.id,
        userId,
        label: cleanLabel,
        filesJson: workspace.filesJson as any,
        envVarsJson: (workspace.envVarsJson ?? []) as any,
        activeFilePath: workspace.activeFilePath,
      },
    });

    return {
      version: "day69-persistent-workspace-v1",
      snapshot,
    };
  }

  async restoreSnapshot(id: string, snapshotId: string, userId: string) {
    const { workspace } = await this.getWorkspace(id, userId);
    const snapshot = await this.prisma.workspaceSnapshot.findFirst({
      where: { id: snapshotId, workspaceId: workspace.id },
    });
    if (!snapshot) {
      throw new NotFoundException(`Snapshot "${snapshotId}" not found.`);
    }

    const updated = await this.prisma.browserWorkspace.update({
      where: { id: workspace.id },
      data: {
        filesJson: snapshot.filesJson as any,
        envVarsJson: (snapshot.envVarsJson ?? []) as any,
        activeFilePath: snapshot.activeFilePath,
      },
    });

    return {
      version: "day69-persistent-workspace-v1",
      restoredSnapshotId: snapshot.id,
      workspace: updated,
    };
  }

  async updatePermissions(
    id: string,
    userId: string,
    input: {
      visibility?: string;
      collaborators?: Array<{ email: string; role: "VIEWER" | "EDITOR" }>;
    },
  ) {
    const { workspace } = await this.getWorkspace(id, userId);
    const allowedVisibility = new Set(["PRIVATE", "PUBLIC_READ", "COLLABORATIVE"]);
    const visibility = allowedVisibility.has(input.visibility?.toUpperCase() ?? "")
      ? input.visibility!.toUpperCase()
      : workspace.visibility;

    const collaborators = (Array.isArray(input.collaborators)
      ? input.collaborators
      : []
    )
      .filter((c) => c.email?.trim())
      .map((c) => ({
        email: c.email.trim().toLowerCase(),
        role: c.role === "EDITOR" ? "EDITOR" : "VIEWER",
      }));

    const updated = await this.prisma.browserWorkspace.update({
      where: { id: workspace.id },
      data: {
        visibility,
        collaboratorsJson: collaborators as any,
      },
    });

    return {
      version: "day69-persistent-workspace-v1",
      visibility: updated.visibility,
      collaborators,
      workspace: updated,
    };
  }
}
