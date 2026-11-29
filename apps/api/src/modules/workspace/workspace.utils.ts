import vm from "node:vm";

export const BROWSER_WORKSPACE_VERSION = "day66-67-browser-workspace-v1";

export interface WorkspaceFile {
  path: string;
  language: string;
  content: string;
}

export interface WorkspaceRuntimeLog {
  timestamp: string;
  level: "info" | "warn" | "error";
  message: string;
}

export interface WorkspaceTerminalEntry {
  id: string;
  command: string;
  output: string;
  exitCode: number;
  createdAt: string;
}

export interface WorkspaceTemplateSpec {
  key: string;
  label: string;
  activeFilePath: string;
  files: WorkspaceFile[];
}

export const WORKSPACE_TEMPLATES: WorkspaceTemplateSpec[] = [
  {
    key: "dsa-ts",
    label: "DSA Sandbox (Multi-File)",
    activeFilePath: "src/index.js",
    files: [
      {
        path: "src/index.js",
        language: "javascript",
        content: `const { LRUCache } = require("./cache.js");

const cache = new LRUCache(2);
cache.put("a", 10);
cache.put("b", 20);
console.log("get(a):", cache.get("a"));
cache.put("c", 30);
console.log("get(b) after eviction:", cache.get("b"));
console.log("Snapshot:", JSON.stringify(cache.snapshot()));`,
      },
      {
        path: "src/cache.js",
        language: "javascript",
        content: `class LRUCache {
  constructor(capacity = 2) {
    this.capacity = capacity;
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return -1;
    const val = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, val);
    return val;
  }
  put(key, val) {
    if (this.map.has(key)) this.map.delete(key);
    else if (this.map.size >= this.capacity) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
    this.map.set(key, val);
  }
  snapshot() {
    return Array.from(this.map.entries());
  }
}
module.exports = { LRUCache };`,
      },
      {
        path: "tests/run.js",
        language: "javascript",
        content: `const { LRUCache } = require("../src/cache.js");
const c = new LRUCache(2);
c.put("x", 1);
c.put("y", 2);
if (c.get("x") !== 1) throw new Error("Expected x=1");
c.put("z", 3);
if (c.get("y") !== -1) throw new Error("Expected y evicted");
console.log("All workspace tests passed!");`,
      },
      {
        path: "package.json",
        language: "json",
        content: `{\n  "name": "dsa-sandbox",\n  "version": "1.0.0",\n  "main": "src/index.js",\n  "scripts": {\n    "start": "node src/index.js",\n    "test": "node tests/run.js"\n  }\n}`,
      },
    ],
  },
  {
    key: "web-widget",
    label: "Web Preview Widget",
    activeFilePath: "index.html",
    files: [
      {
        path: "index.html",
        language: "html",
        content: `<!DOCTYPE html>
<html>
  <head>
    <style>
      body { font-family: system-ui, sans-serif; padding: 20px; background: #f8fafc; color: #0f172a; }
      .card { background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; }
      .badge { display: inline-block; background: #2563eb; color: #fff; padding: 4px 10px; border-radius: 6px; font-size: 12px; }
    </style>
  </head>
  <body>
    <div class="card">
      <span class="badge">SkillDrillCode Live Preview</span>
      <h2>Workspace Runtime Ready</h2>
      <p>Edit index.html or src/index.js and click Build &amp; Run to update this preview.</p>
    </div>
  </body>
</html>`,
      },
      {
        path: "src/index.js",
        language: "javascript",
        content: `console.log("Web widget build succeeded at", new Date().toISOString());`,
      },
    ],
  },
];

function normalizePath(p: string): string {
  return p.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

function resolveVirtualImport(fromPath: string, spec: string): string {
  const cleanSpec = spec.replace(/\\/g, "/");
  if (!cleanSpec.startsWith(".")) return cleanSpec;
  const baseDir = fromPath.includes("/") ? fromPath.split("/").slice(0, -1) : [];
  for (const part of cleanSpec.split("/")) {
    if (part === "." || part === "") continue;
    if (part === "..") baseDir.pop();
    else baseDir.push(part);
  }
  return baseDir.join("/");
}

export function executeWorkspaceBuildAndRun(
  files: WorkspaceFile[],
  entryPath = "src/index.js",
): {
  status: "SUCCESS" | "FAILED";
  logs: WorkspaceRuntimeLog[];
  previewHtml: string;
  durationMs: number;
} {
  const started = Date.now();
  const logs: WorkspaceRuntimeLog[] = [];
  const fileMap = new Map<string, WorkspaceFile>();
  for (const f of files) {
    fileMap.set(normalizePath(f.path), f);
  }

  const log = (level: "info" | "warn" | "error", message: string) => {
    logs.push({
      timestamp: new Date().toISOString(),
      level,
      message,
    });
  };

  log("info", `Worker starting build for ${files.length} workspace file(s)...`);

  const targetEntry = normalizePath(entryPath);
  const requestedFile = fileMap.get(targetEntry);
  const entryFile =
    requestedFile && requestedFile.path.endsWith(".js")
      ? requestedFile
      : fileMap.get("src/index.js") ?? files.find((f) => f.path.endsWith(".js"));

  let status: "SUCCESS" | "FAILED" = "SUCCESS";

  if (requestedFile && requestedFile.path.endsWith(".html")) {
    log("info", `HTML entry "${requestedFile.path}" prepared for Live Preview.`);
  }

  if (entryFile) {
    const moduleCache = new Map<string, unknown>();
    const runModule = (filePath: string): unknown => {
      const norm = normalizePath(filePath);
      if (moduleCache.has(norm)) return moduleCache.get(norm);
      const target = fileMap.get(norm) ?? fileMap.get(`${norm}.js`);
      if (!target) {
        throw new Error(`Cannot find module "${filePath}"`);
      }
      const mod = { exports: {} as Record<string, unknown> };
      moduleCache.set(norm, mod.exports);

      const localConsole = {
        log: (...args: unknown[]) =>
          log("info", args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ")),
        warn: (...args: unknown[]) =>
          log("warn", args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ")),
        error: (...args: unknown[]) =>
          log("error", args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ")),
      };

      const localRequire = (spec: string) => {
        const resolved = resolveVirtualImport(norm, spec);
        return runModule(resolved);
      };

      const wrapped = `(function(require, module, exports, console) {\n${target.content}\n})`;
      const fn = vm.runInNewContext(wrapped, {}, { timeout: 500 });
      fn(localRequire, mod, mod.exports, localConsole);
      moduleCache.set(norm, mod.exports);
      return mod.exports;
    };

    try {
      runModule(entryFile.path);
      log("info", `Build & execution finished in ${Date.now() - started}ms.`);
    } catch (err) {
      status = "FAILED";
      log("error", err instanceof Error ? err.message : "Runtime execution failed");
    }
  } else {
    log("warn", "No .js entry file found; serving static HTML preview if present.");
  }

  const htmlFile = fileMap.get("index.html");
  const previewHtml = htmlFile
    ? htmlFile.content
    : `<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;padding:16px;background:#f8fafc;color:#0f172a;"><h3 style="margin:0 0 8px 0;">Runtime Output (${status})</h3><pre style="background:#fff;border:1px solid #cbd5e1;padding:12px;border-radius:8px;font-size:12px;">${logs
        .map((l) => `[${l.level.toUpperCase()}] ${l.message}`)
        .join("\n")}</pre></body></html>`;

  return {
    status,
    logs,
    previewHtml,
    durationMs: Date.now() - started,
  };
}

export function executeTerminalCommand(
  files: WorkspaceFile[],
  rawCommand: string,
): { output: string; exitCode: number } {
  const cmd = rawCommand.trim();
  if (!cmd) return { output: "", exitCode: 0 };

  const parts = cmd.split(/\s+/);
  const bin = parts[0].toLowerCase();

  if (bin === "help") {
    return {
      output: "Available commands: ls, cat <file>, node <file>, npm test, build, help",
      exitCode: 0,
    };
  }

  if (bin === "ls") {
    return {
      output: files.map((f) => f.path).join("\n"),
      exitCode: 0,
    };
  }

  if (bin === "cat") {
    const targetPath = normalizePath(parts[1] ?? "");
    const found = files.find((f) => normalizePath(f.path) === targetPath);
    if (!found) return { output: `cat: ${parts[1] ?? ""}: No such file`, exitCode: 1 };
    return { output: found.content, exitCode: 0 };
  }

  if (bin === "node") {
    const entry = parts[1] ?? "src/index.js";
    const res = executeWorkspaceBuildAndRun(files, entry);
    return {
      output: res.logs.map((l) => l.message).join("\n"),
      exitCode: res.status === "SUCCESS" ? 0 : 1,
    };
  }

  if (cmd === "npm test" || cmd === "pnpm test" || bin === "test") {
    const res = executeWorkspaceBuildAndRun(files, "tests/run.js");
    return {
      output: res.logs.map((l) => l.message).join("\n"),
      exitCode: res.status === "SUCCESS" ? 0 : 1,
    };
  }

  if (bin === "build" || cmd === "npm run build") {
    const res = executeWorkspaceBuildAndRun(files, "src/index.js");
    return {
      output: res.logs.map((l) => l.message).join("\n"),
      exitCode: res.status === "SUCCESS" ? 0 : 1,
    };
  }

  return {
    output: `Command not recognized: ${cmd}. Type "help" for supported commands.`,
    exitCode: 127,
  };
}
