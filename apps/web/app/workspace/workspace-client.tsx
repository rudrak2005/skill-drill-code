"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WorkspaceDevtoolsPanel } from "./workspace-devtools-panel";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface WorkspaceFile {
  path: string;
  language: string;
  content: string;
}

interface WorkspaceRuntimeLog {
  timestamp: string;
  level: "info" | "warn" | "error";
  message: string;
}

interface WorkspaceTerminalEntry {
  id: string;
  command: string;
  output: string;
  exitCode: number;
  createdAt: string;
}

interface BrowserWorkspaceSummary {
  id: string;
  name: string;
  template: string;
  lastBuildStatus: string;
  activeFilePath: string;
  updatedAt: string;
}

interface BrowserWorkspaceDetail extends BrowserWorkspaceSummary {
  filesJson: WorkspaceFile[];
  runtimeLogsJson: WorkspaceRuntimeLog[];
  previewHtml: string | null;
  terminalHistoryJson: WorkspaceTerminalEntry[];
}

export function WorkspaceClient() {
  const [workspaces, setWorkspaces] = useState<BrowserWorkspaceSummary[]>([]);
  const [activeWorkspace, setActiveWorkspace] =
    useState<BrowserWorkspaceDetail | null>(null);
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [activeFilePath, setActiveFilePath] = useState("src/index.js");
  const [newWorkspaceName, setNewWorkspaceName] = useState("My DSA Workspace");
  const [newTemplate, setNewTemplate] = useState("dsa-ts");
  const [newFilePath, setNewFilePath] = useState("");
  const [runtimeTab, setRuntimeTab] = useState<"logs" | "preview" | "terminal">(
    "logs",
  );
  const [terminalInput, setTerminalInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [runningTerm, setRunningTerm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const initialLoadedRef = useRef(false);

  const loadWorkspaces = useCallback(async () => {
    if (!initialLoadedRef.current) {
      setLoading(true);
    }
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Sign in to open Browser Workspace IDE (${res.status})`);
      }
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      const list: BrowserWorkspaceSummary[] = Array.isArray(payload?.workspaces)
        ? payload.workspaces
        : [];
      setWorkspaces(list);
      setError(null);
      if (list.length > 0 && !initialLoadedRef.current) {
        const firstRes = await fetch(`${API_BASE_URL}/workspaces/${list[0].id}`, {
          credentials: "include",
        });
        if (firstRes.ok) {
          const firstRaw = await firstRes.json();
          const firstPayload = firstRaw?.data ?? firstRaw;
          if (firstPayload?.workspace) {
            const ws: BrowserWorkspaceDetail = firstPayload.workspace;
            setActiveWorkspace(ws);
            setFiles(ws.filesJson ?? []);
            setActiveFilePath(
              ws.activeFilePath || ws.filesJson?.[0]?.path || "src/index.js",
            );
          }
        }
      }
      initialLoadedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workspaces.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspaces();
  }, [loadWorkspaces]);

  const handleSelectWorkspace = async (id: string) => {
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces/${id}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`Could not open workspace (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.workspace) {
        const ws: BrowserWorkspaceDetail = payload.workspace;
        setActiveWorkspace(ws);
        setFiles(ws.filesJson ?? []);
        setActiveFilePath(ws.activeFilePath || ws.filesJson?.[0]?.path || "");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to open workspace.");
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: newWorkspaceName,
          template: newTemplate,
        }),
      });
      if (!res.ok) throw new Error(`Failed to create workspace (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.workspace) {
        const ws: BrowserWorkspaceDetail = payload.workspace;
        setActiveWorkspace(ws);
        setFiles(ws.filesJson ?? []);
        setActiveFilePath(ws.activeFilePath || ws.filesJson?.[0]?.path || "");
        setStatusMsg(`Created workspace "${ws.name}".`);
        await loadWorkspaces();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create workspace.");
    } finally {
      setCreating(false);
    }
  };

  const handleAddFile = () => {
    const clean = newFilePath.trim().replace(/^\/+/, "");
    if (!clean) return;
    if (files.some((f) => f.path === clean)) {
      setActiveFilePath(clean);
      setNewFilePath("");
      return;
    }
    const ext = clean.split(".").pop()?.toLowerCase() ?? "js";
    const language =
      ext === "html" ? "html" : ext === "json" ? "json" : "javascript";
    setFiles((prev) => [
      ...prev,
      { path: clean, language, content: `// ${clean}\n` },
    ]);
    setActiveFilePath(clean);
    setNewFilePath("");
  };

  const handleDeleteFile = (pathToRemove: string) => {
    if (files.length <= 1) return;
    const next = files.filter((f) => f.path !== pathToRemove);
    setFiles(next);
    if (activeFilePath === pathToRemove) {
      setActiveFilePath(next[0]?.path ?? "");
    }
  };

  const handleSaveFiles = async () => {
    if (!activeWorkspace || saving) return;
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/workspaces/${activeWorkspace.id}/files`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ files, activeFilePath }),
        },
      );
      if (!res.ok) throw new Error(`Failed to save files (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.workspace) setActiveWorkspace(payload.workspace);
      setStatusMsg("All workspace files saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save files.");
    } finally {
      setSaving(false);
    }
  };

  const handleBuildAndRun = async () => {
    if (!activeWorkspace || running) return;
    setRunning(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/workspaces/${activeWorkspace.id}/run`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ entryFile: activeFilePath, files }),
        },
      );
      if (!res.ok) throw new Error(`Build & run failed (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.workspace) setActiveWorkspace(payload.workspace);
      setRuntimeTab(
        files.some((f) => f.path === "index.html") ? "preview" : "logs",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Build & run failed.");
    } finally {
      setRunning(false);
    }
  };

  const handleRunTerminal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || runningTerm || !terminalInput.trim()) return;
    setRunningTerm(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/workspaces/${activeWorkspace.id}/terminal`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ command: terminalInput }),
        },
      );
      if (!res.ok) throw new Error(`Terminal command failed (${res.status})`);
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.workspace) setActiveWorkspace(payload.workspace);
      setTerminalInput("");
      setRuntimeTab("terminal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terminal execution error.");
    } finally {
      setRunningTerm(false);
    }
  };

  const currentFile = useMemo(
    () => files.find((f) => f.path === activeFilePath) ?? files[0] ?? null,
    [files, activeFilePath],
  );

  const updateCurrentFileContent = (nextContent: string) => {
    if (!currentFile) return;
    setFiles((prev) =>
      prev.map((f) =>
        f.path === currentFile.path ? { ...f, content: nextContent } : f,
      ),
    );
  };

  const livePreviewSrcDoc = useMemo(() => {
    const htmlFile = files.find((f) => f.path.toLowerCase().endsWith(".html"));
    const cssFiles = files.filter((f) => f.path.toLowerCase().endsWith(".css"));
    const cssTag =
      cssFiles.length > 0
        ? `<style>${cssFiles.map((c) => c.content).join("\n")}</style>`
        : "";
    if (htmlFile) {
      if (cssTag && htmlFile.content.includes("</head>")) {
        return htmlFile.content.replace("</head>", `${cssTag}</head>`);
      }
      return `${cssTag}${htmlFile.content}`;
    }
    if (activeWorkspace?.previewHtml) {
      return activeWorkspace.previewHtml;
    }
    const escaped = (currentFile?.content ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    return `<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;padding:16px;background:#f8fafc;color:#0f172a;"><div style="font-size:12px;color:#475569;margin-bottom:8px;">Live Code Preview: <strong>${currentFile?.path ?? "workspace"}</strong></div><pre style="background:#fff;border:1px solid #cbd5e1;padding:12px;border-radius:8px;font-size:12px;overflow:auto;">${escaped}</pre></body></html>`;
  }, [files, activeWorkspace?.previewHtml, currentFile]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 pb-20 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Browser Workspace & Runtime IDE
          </h1>
          <p className="mt-1 text-sm text-muted">
            Multi-file browser editor, virtual file tree, worker build/run,
            runtime logs, live HTML preview, and interactive terminal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/projects"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            DSA Projects
          </Link>
          <Link
            href="/visualization"
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted"
          >
            Visualizer
          </Link>
        </div>
      </header>

      {/* Create / Switch Workspace Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5">
        <form
          onSubmit={handleCreateWorkspace}
          className="flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            value={newWorkspaceName}
            onChange={(e) => setNewWorkspaceName(e.target.value)}
            placeholder="Workspace name"
            className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
          />
          <select
            value={newTemplate}
            onChange={(e) => setNewTemplate(e.target.value)}
            className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-accent"
          >
            <option value="dsa-ts">DSA Sandbox (Multi-File)</option>
            <option value="web-widget">Web Preview Widget</option>
          </select>
          <button
            type="submit"
            disabled={creating}
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {creating ? "Creating..." : "New Workspace"}
          </button>
        </form>

        {workspaces.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted">Switch:</span>
            <select
              value={activeWorkspace?.id ?? ""}
              onChange={(e) => void handleSelectWorkspace(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-accent"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name} ({ws.lastBuildStatus})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm text-foreground">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          Loading workspace...
        </div>
      ) : !activeWorkspace ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <h2 className="text-base font-semibold text-foreground">
            Create your first Browser Workspace
          </h2>
          <p className="mt-1 text-sm text-muted">
            Click &ldquo;New Workspace&rdquo; above to initialize a multi-file
            project with runtime logs, preview, and terminal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* File Tree (Day 66) */}
          <aside className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 lg:col-span-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                File Tree
              </h2>
              <span className="text-xs text-muted tabular-nums">
                {files.length} files
              </span>
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={newFilePath}
                onChange={(e) => setNewFilePath(e.target.value)}
                placeholder="src/helper.js"
                className="min-w-0 flex-1 rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={handleAddFile}
                className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface"
              >
                + File
              </button>
            </div>

            <div className="flex flex-col gap-1">
              {files.map((f) => {
                const isSelected = f.path === currentFile?.path;
                return (
                  <div
                    key={f.path}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                      isSelected
                        ? "border-accent bg-surface-muted font-medium text-foreground"
                        : "border-transparent text-muted hover:bg-surface-muted hover:text-foreground"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveFilePath(f.path)}
                      className="min-w-0 flex-1 truncate text-left font-mono"
                    >
                      {f.path}
                    </button>
                    {files.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFile(f.path)}
                        aria-label={`Delete ${f.path}`}
                        className="ml-2 text-xs text-muted hover:text-foreground"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Multi-File Editor & Runtime (Days 66 & 67) */}
          <section className="flex flex-col gap-4 lg:col-span-9">
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {files.map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => setActiveFilePath(f.path)}
                      className={`rounded-md border px-2.5 py-1 font-mono text-xs ${
                        f.path === currentFile?.path
                          ? "border-accent bg-accent text-white"
                          : "border-border bg-surface-muted text-muted hover:text-foreground"
                      }`}
                    >
                      {f.path}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveFiles()}
                    disabled={saving}
                    className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-surface disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Save Files"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBuildAndRun()}
                    disabled={running}
                    className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                  >
                    {running ? "Running..." : "Build & Run"}
                  </button>
                </div>
              </div>

              <textarea
                rows={13}
                value={currentFile?.content ?? ""}
                onChange={(e) => updateCurrentFileContent(e.target.value)}
                spellCheck={false}
                className="mt-3 w-full rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs leading-relaxed text-foreground outline-none focus:border-accent"
              />
            </div>

            {/* Day 67: Logs, Live Preview & Terminal */}
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { key: "logs", label: "Runtime Logs" },
                      { key: "preview", label: "Live Preview" },
                      { key: "terminal", label: "Terminal" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setRuntimeTab(tab.key)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        runtimeTab === tab.key
                          ? "border-accent bg-accent text-white"
                          : "border-border bg-surface-muted text-muted hover:text-foreground"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <span className="rounded border border-border bg-surface-muted px-2 py-0.5 text-xs font-medium text-foreground">
                  Build: {activeWorkspace.lastBuildStatus}
                </span>
              </div>

              {runtimeTab === "logs" && (
                <div className="mt-3 max-h-56 overflow-y-auto rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs">
                  {(activeWorkspace.runtimeLogsJson ?? []).length === 0 ? (
                    <span className="text-muted">
                      Click &ldquo;Build &amp; Run&rdquo; to execute workspace entry file.
                    </span>
                  ) : (
                    activeWorkspace.runtimeLogsJson.map((log, idx) => (
                      <div key={idx} className="py-0.5 text-foreground">
                        <span className="text-muted">
                          [{log.level.toUpperCase()}]{" "}
                        </span>
                        {log.message}
                      </div>
                    ))
                  )}
                </div>
              )}

              {runtimeTab === "preview" && (
                <div className="mt-3 overflow-hidden rounded-lg border border-border bg-white">
                  <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] text-neutral-600">
                    <span>
                      {files.some((f) => f.path.toLowerCase().endsWith(".html"))
                        ? "Live HTML/CSS Preview (updates as you type)"
                        : "Live Output Preview"}
                    </span>
                    <span className="font-medium text-emerald-700">Live Sync</span>
                  </div>
                  <iframe
                    title="Workspace Live Preview"
                    sandbox="allow-scripts"
                    srcDoc={livePreviewSrcDoc}
                    className="h-64 w-full border-0"
                  />
                </div>
              )}

              {runtimeTab === "terminal" && (
                <div className="mt-3 flex flex-col gap-2">
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs">
                    {(activeWorkspace.terminalHistoryJson ?? []).length === 0 ? (
                      <div className="text-muted">
                        Try: ls, cat src/index.js, node src/index.js, npm test, help
                      </div>
                    ) : (
                      activeWorkspace.terminalHistoryJson.map((entry) => (
                        <div key={entry.id} className="mb-2">
                          <div className="font-semibold text-foreground">
                            $ {entry.command}
                          </div>
                          <pre className="whitespace-pre-wrap text-muted">
                            {entry.output}
                          </pre>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleRunTerminal} className="flex gap-2">
                    <input
                      type="text"
                      value={terminalInput}
                      onChange={(e) => setTerminalInput(e.target.value)}
                      placeholder="Enter command (e.g. npm test, ls, node src/index.js)..."
                      className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-mono text-xs text-foreground outline-none focus:border-accent"
                    />
                    <button
                      type="submit"
                      disabled={runningTerm}
                      className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                    >
                      {runningTerm ? "Running..." : "Run"}
                    </button>
                  </form>
                </div>
              )}
            </div>

            <WorkspaceDevtoolsPanel
              workspaceId={activeWorkspace.id}
              files={files}
              initialEnvVars={(activeWorkspace as any).envVarsJson}
              initialGitHistory={(activeWorkspace as any).gitHistoryJson}
              initialVisibility={(activeWorkspace as any).visibility}
              initialCollaborators={(activeWorkspace as any).collaboratorsJson}
              onWorkspaceUpdated={(ws) => {
                setActiveWorkspace(ws);
                if (Array.isArray(ws.filesJson)) setFiles(ws.filesJson);
              }}
            />
          </section>
        </div>
      )}
    </div>
  );
}
