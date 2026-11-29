import crypto from "node:crypto";
import type { WorkspaceFile } from "./workspace.utils.js";

export const WORKSPACE_DEVTOOLS_VERSION = "day68-devtools-v1";

export interface WorkspaceEnvVar {
  key: string;
  value: string;
  isSecret?: boolean;
}

export interface WorkspaceGitCommit {
  hash: string;
  message: string;
  author: string;
  fileCount: number;
  createdAt: string;
}

export interface ApiTesterResult {
  status: number;
  statusText: string;
  durationMs: number;
  headers: Record<string, string>;
  body: string;
}

export function installWorkspacePackage(
  files: WorkspaceFile[],
  pkgName: string,
  pkgVersion = "^1.0.0",
): { files: WorkspaceFile[]; dependencies: Record<string, string> } {
  const cleanName = pkgName.trim();
  if (!cleanName) {
    throw new Error("Package name is required.");
  }

  const pkgIdx = files.findIndex((f) => f.path === "package.json");
  let pkgObj: Record<string, any> = {
    name: "algoarena-workspace",
    version: "1.0.0",
    dependencies: {},
  };

  if (pkgIdx >= 0) {
    try {
      pkgObj = JSON.parse(files[pkgIdx].content);
    } catch {
      // Keep default object if malformed
    }
  }

  const deps: Record<string, string> = {
    ...(pkgObj.dependencies ?? {}),
    [cleanName]: pkgVersion.trim() || "^1.0.0",
  };
  pkgObj.dependencies = deps;

  const updatedPkgFile: WorkspaceFile = {
    path: "package.json",
    language: "json",
    content: JSON.stringify(pkgObj, null, 2),
  };

  const nextFiles =
    pkgIdx >= 0
      ? files.map((f, idx) => (idx === pkgIdx ? updatedPkgFile : f))
      : [...files, updatedPkgFile];

  return { files: nextFiles, dependencies: deps };
}

export function removeWorkspacePackage(
  files: WorkspaceFile[],
  pkgName: string,
): { files: WorkspaceFile[]; dependencies: Record<string, string> } {
  const pkgIdx = files.findIndex((f) => f.path === "package.json");
  if (pkgIdx < 0) return { files, dependencies: {} };

  let pkgObj: Record<string, any> = {};
  try {
    pkgObj = JSON.parse(files[pkgIdx].content);
  } catch {
    return { files, dependencies: {} };
  }

  const deps = { ...(pkgObj.dependencies ?? {}) };
  delete deps[pkgName.trim()];
  pkgObj.dependencies = deps;

  const nextFiles = files.map((f, idx) =>
    idx === pkgIdx
      ? { ...f, content: JSON.stringify(pkgObj, null, 2) }
      : f,
  );
  return { files: nextFiles, dependencies: deps };
}

export function createWorkspaceCommit(
  files: WorkspaceFile[],
  history: WorkspaceGitCommit[],
  message: string,
  author = "developer",
): WorkspaceGitCommit[] {
  const cleanMsg = message.trim() || "chore: update workspace files";
  const digest = crypto
    .createHash("sha1")
    .update(`${Date.now()}:${cleanMsg}:${files.map((f) => f.path).join(",")}`)
    .digest("hex")
    .slice(0, 7);

  const commit: WorkspaceGitCommit = {
    hash: digest,
    message: cleanMsg,
    author,
    fileCount: files.length,
    createdAt: new Date().toISOString(),
  };
  return [commit, ...history].slice(0, 30);
}

export async function executeApiTesterRequest(input: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: string;
}): Promise<ApiTesterResult> {
  const started = Date.now();
  const method = (input.method || "GET").toUpperCase();
  const url = (input.url || "").trim();

  if (!url) {
    throw new Error("Target URL is required.");
  }

  // Built-in local echo/health simulation for quick testing without external network
  if (url.startsWith("mock://") || url.startsWith("/mock/")) {
    return {
      status: 200,
      statusText: "OK (Mock)",
      durationMs: Date.now() - started,
      headers: { "content-type": "application/json", "x-workspace-mock": "true" },
      body: JSON.stringify(
        {
          ok: true,
          method,
          url,
          receivedHeaders: input.headers ?? {},
          receivedBody: input.body ?? null,
          timestamp: new Date().toISOString(),
        },
        null,
        2,
      ),
    };
  }

  const parsed = new URL(url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http://, https://, or mock:// URLs are supported.");
  }

  const res = await fetch(parsed.toString(), {
    method,
    headers: input.headers,
    body:
      method !== "GET" && method !== "HEAD" && input.body
        ? input.body
        : undefined,
  });

  const text = await res.text();
  const resHeaders: Record<string, string> = {};
  res.headers.forEach((v, k) => {
    resHeaders[k] = v;
  });

  return {
    status: res.status,
    statusText: res.statusText,
    durationMs: Date.now() - started,
    headers: resHeaders,
    body: text.slice(0, 8000),
  };
}
