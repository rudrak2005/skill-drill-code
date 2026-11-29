"use client";

import { useState } from "react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/+$/, "");

interface WorkspaceFile {
  path: string;
  language: string;
  content: string;
}

interface WorkspaceEnvVar {
  key: string;
  value: string;
  isSecret?: boolean;
}

interface WorkspaceGitCommit {
  hash: string;
  message: string;
  author: string;
  fileCount: number;
  createdAt: string;
}

interface ApiTesterResult {
  status: number;
  statusText: string;
  durationMs: number;
  headers: Record<string, string>;
  body: string;
}

interface WorkspaceCollaborator {
  email: string;
  role: "VIEWER" | "EDITOR";
}

interface WorkspaceSnapshotItem {
  id: string;
  label: string;
  activeFilePath: string;
  createdAt: string;
}

interface Props {
  workspaceId: string;
  files: WorkspaceFile[];
  initialEnvVars?: WorkspaceEnvVar[] | null;
  initialGitHistory?: WorkspaceGitCommit[] | null;
  initialVisibility?: string;
  initialCollaborators?: WorkspaceCollaborator[] | null;
  onWorkspaceUpdated: (ws: any) => void;
}

export function WorkspaceDevtoolsPanel({
  workspaceId,
  files,
  initialEnvVars,
  initialGitHistory,
  initialVisibility,
  initialCollaborators,
  onWorkspaceUpdated,
}: Props) {
  const [tab, setTab] = useState<
    | "packages"
    | "env"
    | "git"
    | "import_export"
    | "api_tester"
    | "snapshots"
    | "permissions"
  >("packages");

  // Package manager
  const [pkgName, setPkgName] = useState("lodash");
  const [pkgVersion, setPkgVersion] = useState("^4.17.21");
  const [pkgBusy, setPkgBusy] = useState(false);

  // Env vars
  const [envVars, setEnvVars] = useState<WorkspaceEnvVar[]>(
    Array.isArray(initialEnvVars) && initialEnvVars.length > 0
      ? initialEnvVars
      : [{ key: "PORT", value: "3000", isSecret: false }],
  );
  const [envBusy, setEnvBusy] = useState(false);

  // Git
  const [commitMsg, setCommitMsg] = useState("feat: update workspace implementation");
  const [gitHistory, setGitHistory] = useState<WorkspaceGitCommit[]>(
    Array.isArray(initialGitHistory) ? initialGitHistory : [],
  );
  const [gitBusy, setGitBusy] = useState(false);

  // Import / Export
  const [bundleJson, setBundleJson] = useState("");
  const [ioBusy, setIoBusy] = useState(false);

  // API Tester
  const [apiMethod, setApiMethod] = useState("GET");
  const [apiUrl, setApiUrl] = useState("mock://workspace/health");
  const [apiBody, setApiBody] = useState('{"hello":"world"}');
  const [apiResponse, setApiResponse] = useState<ApiTesterResult | null>(null);
  const [apiBusy, setApiBusy] = useState(false);

  // Day 69: Snapshots & Permissions
  const [snapshots, setSnapshots] = useState<WorkspaceSnapshotItem[]>([]);
  const [snapshotLabel, setSnapshotLabel] = useState("Checkpoint v1");
  const [snapBusy, setSnapBusy] = useState(false);
  const [visibility, setVisibility] = useState(initialVisibility || "PRIVATE");
  const [collaborators, setCollaborators] = useState<WorkspaceCollaborator[]>(
    Array.isArray(initialCollaborators) ? initialCollaborators : [],
  );
  const [newCollabEmail, setNewCollabEmail] = useState("");
  const [newCollabRole, setNewCollabRole] = useState<"VIEWER" | "EDITOR">("VIEWER");
  const [permBusy, setPermBusy] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);

  const parsedDeps: Record<string, string> = (() => {
    const pkgFile = files.find((f) => f.path === "package.json");
    if (!pkgFile) return {};
    try {
      return JSON.parse(pkgFile.content)?.dependencies ?? {};
    } catch {
      return {};
    }
  })();

  const handlePackageAction = async (
    name: string,
    action: "install" | "remove",
  ) => {
    if (!name.trim() || pkgBusy) return;
    setPkgBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/packages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, version: pkgVersion, action }),
      });
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.workspace) onWorkspaceUpdated(payload.workspace);
      setNotice(
        action === "install"
          ? `Installed ${name}@${pkgVersion} in package.json.`
          : `Removed ${name} from package.json.`,
      );
    } finally {
      setPkgBusy(false);
    }
  };

  const handleSaveEnvVars = async () => {
    setEnvBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/env`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ envVars }),
      });
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.workspace) onWorkspaceUpdated(payload.workspace);
      setNotice("Saved environment variables to PostgreSQL.");
    } finally {
      setEnvBusy(false);
    }
  };

  const handleGitCommit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gitBusy) return;
    setGitBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/git/commit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message: commitMsg }),
      });
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (Array.isArray(payload?.gitHistory)) setGitHistory(payload.gitHistory);
      if (payload?.workspace) onWorkspaceUpdated(payload.workspace);
      setNotice(`Committed ${payload?.commit?.hash ?? "snapshot"}.`);
    } finally {
      setGitBusy(false);
    }
  };

  const handleExport = async () => {
    setIoBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/export`, {
        credentials: "include",
      });
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      setBundleJson(JSON.stringify(payload?.bundle ?? {}, null, 2));
      setNotice("Exported workspace bundle JSON.");
    } finally {
      setIoBusy(false);
    }
  };

  const handleImport = async () => {
    if (!bundleJson.trim()) return;
    setIoBusy(true);
    setNotice(null);
    try {
      const parsed = JSON.parse(bundleJson);
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(parsed),
      });
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.workspace) onWorkspaceUpdated(payload.workspace);
      setNotice("Imported workspace bundle into PostgreSQL.");
    } catch {
      setNotice("Invalid JSON bundle format.");
    } finally {
      setIoBusy(false);
    }
  };

  const handleApiTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (apiBusy) return;
    setApiBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/api-test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          method: apiMethod,
          url: apiUrl,
          headers: { "Content-Type": "application/json" },
          body: apiBody,
        }),
      });
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.response) setApiResponse(payload.response);
    } finally {
      setApiBusy(false);
    }
  };

  const loadSnapshots = async () => {
    const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/snapshots`, {
      credentials: "include",
    });
    const raw = await res.json();
    const payload = raw?.data ?? raw;
    if (Array.isArray(payload?.snapshots)) setSnapshots(payload.snapshots);
  };

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (snapBusy) return;
    setSnapBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/snapshots`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ label: snapshotLabel }),
      });
      if (res.ok) {
        await loadSnapshots();
        setNotice(`Saved snapshot "${snapshotLabel}".`);
      }
    } finally {
      setSnapBusy(false);
    }
  };

  const handleRestoreSnapshot = async (snapshotId: string) => {
    setSnapBusy(true);
    setNotice(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/workspaces/${workspaceId}/snapshots/${snapshotId}/restore`,
        { method: "POST", credentials: "include" },
      );
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.workspace) onWorkspaceUpdated(payload.workspace);
      setNotice("Restored workspace state from snapshot.");
    } finally {
      setSnapBusy(false);
    }
  };

  const handleSavePermissions = async () => {
    setPermBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/permissions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ visibility, collaborators }),
      });
      const raw = await res.json();
      const payload = raw?.data ?? raw;
      if (payload?.workspace) onWorkspaceUpdated(payload.workspace);
      setNotice("Updated workspace visibility & collaborator permissions.");
    } finally {
      setPermBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "packages", label: "Packages" },
              { key: "env", label: "Env Vars" },
              { key: "git", label: "Git" },
              { key: "import_export", label: "Import / Export" },
              { key: "api_tester", label: "API Tester" },
              { key: "snapshots", label: "Snapshots" },
              { key: "permissions", label: "Permissions" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                if (t.key === "snapshots") void loadSnapshots();
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                tab === t.key
                  ? "border-accent bg-accent text-white"
                  : "border-border bg-surface-muted text-muted hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {notice && <span className="text-xs text-muted">{notice}</span>}
      </div>

      {tab === "packages" && (
        <div className="mt-3 flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              placeholder="Package name (e.g. zod)"
              className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
            />
            <input
              type="text"
              value={pkgVersion}
              onChange={(e) => setPkgVersion(e.target.value)}
              placeholder="^1.0.0"
              className="w-28 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
            />
            <button
              type="button"
              disabled={pkgBusy}
              onClick={() => void handlePackageAction(pkgName, "install")}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {pkgBusy ? "Installing..." : "Install Package"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(parsedDeps).length === 0 ? (
              <span className="text-xs text-muted">No dependencies in package.json yet.</span>
            ) : (
              Object.entries(parsedDeps).map(([name, ver]) => (
                <div
                  key={name}
                  className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-xs"
                >
                  <span className="font-mono text-foreground">
                    {name}@{ver}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handlePackageAction(name, "remove")}
                    className="text-muted hover:text-foreground"
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "env" && (
        <div className="mt-3 flex flex-col gap-2.5">
          {envVars.map((v, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={v.key}
                onChange={(e) =>
                  setEnvVars((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, key: e.target.value } : item,
                    ),
                  )
                }
                placeholder="KEY"
                className="w-40 rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 font-mono text-xs text-foreground outline-none focus:border-accent"
              />
              <input
                type={v.isSecret ? "password" : "text"}
                value={v.value}
                onChange={(e) =>
                  setEnvVars((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, value: e.target.value } : item,
                    ),
                  )
                }
                placeholder="VALUE"
                className="flex-1 rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 font-mono text-xs text-foreground outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={() =>
                  setEnvVars((prev) => prev.filter((_, i) => i !== idx))
                }
                className="rounded border border-border bg-surface-muted px-2 py-1 text-xs text-muted hover:text-foreground"
              >
                Remove
              </button>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setEnvVars((prev) => [...prev, { key: "", value: "" }])
              }
              className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground"
            >
              + Add Variable
            </button>
            <button
              type="button"
              disabled={envBusy}
              onClick={() => void handleSaveEnvVars()}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {envBusy ? "Saving..." : "Save Env Vars"}
            </button>
          </div>
        </div>
      )}

      {tab === "git" && (
        <div className="mt-3 flex flex-col gap-3">
          <form onSubmit={handleGitCommit} className="flex gap-2">
            <input
              type="text"
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              placeholder="Commit message..."
              className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={gitBusy}
              className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {gitBusy ? "Committing..." : "Commit Snapshot"}
            </button>
          </form>
          <div className="flex max-h-40 flex-col gap-1.5 overflow-y-auto">
            {gitHistory.length === 0 ? (
              <span className="text-xs text-muted">No commits yet.</span>
            ) : (
              gitHistory.map((c) => (
                <div
                  key={c.hash}
                  className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs"
                >
                  <span className="text-foreground">
                    <span className="font-mono text-muted">{c.hash}</span> ·{" "}
                    {c.message}
                  </span>
                  <span className="text-muted tabular-nums">{c.fileCount} files</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "import_export" && (
        <div className="mt-3 flex flex-col gap-2.5">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={ioBusy}
              onClick={() => void handleExport()}
              className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground"
            >
              Export Workspace JSON
            </button>
            <button
              type="button"
              disabled={ioBusy || !bundleJson.trim()}
              onClick={() => void handleImport()}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              Import JSON Bundle
            </button>
          </div>
          <textarea
            rows={5}
            value={bundleJson}
            onChange={(e) => setBundleJson(e.target.value)}
            placeholder="Exported workspace JSON appears here, or paste JSON to import..."
            className="w-full rounded-lg border border-border bg-surface-muted p-2.5 font-mono text-xs text-foreground outline-none focus:border-accent"
          />
        </div>
      )}

      {tab === "api_tester" && (
        <div className="mt-3 flex flex-col gap-3">
          <form onSubmit={handleApiTest} className="flex flex-wrap gap-2">
            <select
              value={apiMethod}
              onChange={(e) => setApiMethod(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>
            <input
              type="text"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="mock://workspace/health or https://..."
              className="min-w-[220px] flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-mono text-xs text-foreground outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={apiBusy}
              className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {apiBusy ? "Sending..." : "Send Request"}
            </button>
          </form>
          {apiMethod !== "GET" && (
            <textarea
              rows={2}
              value={apiBody}
              onChange={(e) => setApiBody(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface-muted p-2 font-mono text-xs text-foreground"
            />
          )}
          {apiResponse && (
            <div className="rounded-lg border border-border bg-surface-muted p-3 text-xs">
              <div className="flex items-center justify-between font-medium text-foreground tabular-nums">
                <span>
                  Status: {apiResponse.status} {apiResponse.statusText}
                </span>
                <span>{apiResponse.durationMs}ms</span>
              </div>
              <pre className="mt-2 max-h-36 overflow-auto font-mono text-xs text-muted">
                {apiResponse.body}
              </pre>
            </div>
          )}
        </div>
      )}

      {tab === "snapshots" && (
        <div className="mt-3 flex flex-col gap-3">
          <form onSubmit={handleCreateSnapshot} className="flex gap-2">
            <input
              type="text"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              placeholder="Snapshot label..."
              className="flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={snapBusy}
              className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {snapBusy ? "Saving..." : "Save Snapshot"}
            </button>
          </form>
          <div className="flex max-h-40 flex-col gap-1.5 overflow-y-auto">
            {snapshots.length === 0 ? (
              <span className="text-xs text-muted">No snapshots saved yet.</span>
            ) : (
              snapshots.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs"
                >
                  <span className="font-medium text-foreground">
                    {s.label} ({s.activeFilePath})
                  </span>
                  <button
                    type="button"
                    disabled={snapBusy}
                    onClick={() => void handleRestoreSnapshot(s.id)}
                    className="rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    Restore
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "permissions" && (
        <div className="mt-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-muted">Visibility</label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground"
            >
              <option value="PRIVATE">Private (Owner Only)</option>
              <option value="PUBLIC_READ">Public Read-Only</option>
              <option value="COLLABORATIVE">Collaborative</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="email"
              value={newCollabEmail}
              onChange={(e) => setNewCollabEmail(e.target.value)}
              placeholder="teammate@example.com"
              className="min-w-[200px] flex-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
            />
            <select
              value={newCollabRole}
              onChange={(e) =>
                setNewCollabRole(e.target.value as "VIEWER" | "EDITOR")
              }
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="VIEWER">Viewer</option>
              <option value="EDITOR">Editor</option>
            </select>
            <button
              type="button"
              onClick={() => {
                if (!newCollabEmail.trim()) return;
                setCollaborators((prev) => [
                  ...prev,
                  { email: newCollabEmail.trim().toLowerCase(), role: newCollabRole },
                ]);
                setNewCollabEmail("");
              }}
              className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground"
            >
              + Add
            </button>
            <button
              type="button"
              disabled={permBusy}
              onClick={() => void handleSavePermissions()}
              className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {permBusy ? "Saving..." : "Save Permissions"}
            </button>
          </div>
          {collaborators.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {collaborators.map((c, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-xs"
                >
                  <span className="text-foreground">
                    {c.email} ({c.role})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCollaborators((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-muted hover:text-foreground"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
