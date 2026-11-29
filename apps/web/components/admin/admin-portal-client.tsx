"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export type AdminSection =
  | "overview"
  | "users"
  | "roles"
  | "permissions"
  | "submissions"
  | "community"
  | "reports"
  | "reviews"
  | "test-suites"
  | "ai-monitoring"
  | "announcements"
  | "analytics"
  | "security"
  | "audit-logs"
  | "settings";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4000/api/v1"
    : "")
).replace(/\/+$/, "");

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const raw = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      raw?.error?.message || raw?.message || `Request failed (${res.status})`,
    );
  }
  return (raw?.data ?? raw) as T;
}

export function AdminPortalClient({ section }: { section: AdminSection }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [data, setData] = useState<Record<string, any> | null>(null);

  // Users filters & detail modal
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [userStatusFilter, setUserStatusFilter] = useState("ALL");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetail, setUserDetail] = useState<Record<string, any> | null>(
    null,
  );
  const [userDetailTab, setUserDetailTab] = useState("overview");
  const [actionReason, setActionReason] = useState("");
  const [roleToAssign, setRoleToAssign] = useState("MODERATOR");

  // Announcements form
  const [annTitle, setAnnTitle] = useState("");
  const [annContent, setAnnContent] = useState("");
  const [annAudience, setAnnAudience] = useState("ALL");

  // Super Admin Provisioning & Email Update
  const [provEmail, setProvEmail] = useState("");
  const [provName, setProvName] = useState("");
  const [provPassword, setProvPassword] = useState("");
  const [provRole, setProvRole] = useState("ADMIN");
  const [emailTargetId, setEmailTargetId] = useState("");
  const [emailNewVal, setEmailNewVal] = useState("");

  const loadSection = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (section === "overview" || section === "analytics") {
        setData(await adminFetch("/admin/overview"));
      } else if (section === "users") {
        const params = new URLSearchParams({
          ...(userSearch.trim() ? { search: userSearch.trim() } : {}),
          ...(userRoleFilter !== "ALL" ? { role: userRoleFilter } : {}),
          ...(userStatusFilter !== "ALL" ? { status: userStatusFilter } : {}),
        });
        setData(await adminFetch(`/admin/users?${params}`));
      } else if (section === "roles" || section === "permissions") {
        setData({ roles: await adminFetch("/admin/roles") });
      } else if (section === "submissions") {
        setData(await adminFetch("/admin/submissions"));
      } else if (section === "reports" || section === "community") {
        setData({ reports: await adminFetch("/admin/moderation/reports") });
      } else if (section === "ai-monitoring") {
        setData(await adminFetch("/admin/ai-monitoring"));
      } else if (section === "test-suites") {
        setData(await adminFetch("/admin/test-suites"));
      } else if (section === "announcements") {
        setData({ announcements: await adminFetch("/admin/announcements") });
      } else if (section === "security") {
        setData(await adminFetch("/admin/security"));
      } else if (section === "audit-logs") {
        setData({ logs: await adminFetch("/admin/audit-logs?limit=60") });
      } else if (section === "settings") {
        setData(await adminFetch("/admin/settings"));
      } else if (section === "reviews") {
        setData(await adminFetch("/admin/problem-reviews"));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load admin section.",
      );
    } finally {
      setLoading(false);
    }
  }, [section, userSearch, userRoleFilter, userStatusFilter]);

  useEffect(() => {
    void loadSection();
  }, [loadSection]);

  const openUserDetail = async (id: string) => {
    setSelectedUserId(id);
    setUserDetailTab("overview");
    try {
      setUserDetail(await adminFetch(`/admin/users/${id}`));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load user detail.",
      );
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-xl border border-border bg-surface" />
        <div className="h-72 animate-pulse rounded-xl border border-border bg-surface" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-16">
      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-xs text-success">
          {notice}
        </div>
      )}

      {(section === "overview" || section === "analytics") && data?.kpis && (
        <div className="space-y-6">
          <header className="border-b border-border pb-3">
            <h1 className="text-xl font-bold text-foreground">
              {section === "analytics"
                ? "Platform Analytics"
                : "Admin Overview Dashboard"}
            </h1>
            <p className="text-xs text-muted">
              Live database KPIs, operational health, and administrative audit feed.
            </p>
          </header>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ["Total Users", data.kpis.totalUsers],
              ["Daily Active (24h)", data.kpis.dailyActiveUsers],
              ["Weekly Active (7d)", data.kpis.weeklyActiveUsers],
              ["Monthly Active (30d)", data.kpis.monthlyActiveUsers],
              ["New Regs (7d)", data.kpis.newRegistrations7d],
              ["Published Problems", data.kpis.publishedProblems],
              ["Total Submissions", data.kpis.totalSubmissions],
              ["Pending Reviews", data.kpis.pendingReviews],
              ["Active Contests", data.kpis.activeContests],
              ["Open Reports", data.kpis.openReports],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="rounded-xl border border-border bg-surface p-3.5"
              >
                <p className="text-[11px] text-muted">{label}</p>
                <p className="mt-1 text-xl font-bold text-foreground">{val}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="border-b border-border pb-2 text-sm font-semibold text-foreground">
                Operational Monitoring
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-surface-muted p-3">
                  API Status:{" "}
                  <strong className="text-success">
                    {data.operational?.apiStatus}
                  </strong>
                </div>
                <div className="rounded-lg bg-surface-muted p-3">
                  DB Latency:{" "}
                  <strong className="text-foreground">
                    {data.operational?.dbLatencyMs} ms
                  </strong>
                </div>
                <div className="rounded-lg bg-surface-muted p-3">
                  Failed AI Jobs:{" "}
                  <strong className="text-foreground">
                    {data.operational?.failedAiJobs}
                  </strong>
                </div>
                <div className="rounded-lg bg-surface-muted p-3">
                  Queued Executions:{" "}
                  <strong className="text-foreground">
                    {data.operational?.pendingExecutionJobs}
                  </strong>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="border-b border-border pb-2 text-sm font-semibold text-foreground">
                Recent Admin Actions
              </h2>
              <div className="mt-3 space-y-2 text-xs">
                {(data.recentAuditLogs ?? []).slice(0, 5).map((log: any) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between rounded bg-surface-muted px-3 py-2"
                  >
                    <span className="font-medium text-foreground">
                      {log.action}
                    </span>
                    <span className="text-muted">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {section === "users" && (
        <div className="space-y-4">
          <header className="border-b border-border pb-3">
            <h1 className="text-xl font-bold text-foreground">
              User Management ({data?.total ?? 0})
            </h1>
          </header>

          <div className="grid gap-2.5 sm:grid-cols-4">
            <input
              type="search"
              placeholder="Search username, email, ID..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground sm:col-span-2"
            />
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
            >
              <option value="ALL">All Roles</option>
              {[
                "USER",
                "VERIFIED_USER",
                "MODERATOR",
                "PROBLEM_SETTER",
                "REVIEWER",
                "ADMIN",
                "SUPER_ADMIN",
              ].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <select
              value={userStatusFilter}
              onChange={(e) => setUserStatusFilter(e.target.value)}
              className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="PENDING_VERIFICATION">PENDING</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted text-muted">
                <tr>
                  <th className="p-3">User</th>
                  <th className="p-3">Roles</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Subs / Rating</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(data?.users ?? []).map((u: any) => (
                  <tr key={u.id}>
                    <td className="p-3">
                      <p className="font-semibold text-foreground">
                        {u.displayName} (@{u.username})
                      </p>
                      {u.email && <p className="text-muted">{u.email}</p>}
                    </td>
                    <td className="p-3 text-accent">{u.roles.join(", ") || "USER"}</td>
                    <td className="p-3">{u.status}</td>
                    <td className="p-3">
                      {u.totalSubmissions} subs • {u.rating ?? 1200}
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => void openUserDetail(u.id)}
                        className="rounded bg-accent px-2.5 py-1 text-accent-foreground"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selectedUserId && userDetail && (
            <div className="rounded-xl border border-accent/40 bg-surface p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="text-base font-bold text-foreground">
                  User Detail: {userDetail.user.displayName}
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedUserId(null)}
                  className="text-xs text-muted hover:text-foreground"
                >
                  Close
                </button>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs">
                {[
                  "overview",
                  "profile",
                  "coding",
                  "submissions",
                  "contests",
                  "community",
                  "security",
                  "reports",
                  "audits",
                  "actions",
                ].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setUserDetailTab(t)}
                    className={`rounded-lg px-3 py-1.5 capitalize ${
                      userDetailTab === t
                        ? "bg-accent text-accent-foreground"
                        : "bg-surface-muted text-muted"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {userDetailTab === "overview" && (
                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded bg-surface-muted p-3">
                    Status: <strong>{userDetail.user.status}</strong>
                  </div>
                  <div className="rounded bg-surface-muted p-3">
                    Roles: <strong>{userDetail.user.roles.join(", ") || "USER"}</strong>
                  </div>
                  <div className="rounded bg-surface-muted p-3">
                    Rating: <strong>{userDetail.codingStats.rating}</strong>
                  </div>
                </div>
              )}

              {userDetailTab === "actions" && (
                <div className="space-y-3 text-xs">
                  <input
                    type="text"
                    placeholder="Mandatory administrative reason..."
                    value={actionReason}
                    onChange={(e) => setActionReason(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-foreground"
                  />
                  <div className="flex flex-wrap gap-2">
                    {["VERIFY", "SUSPEND", "RESTORE", "REVOKE_SESSIONS", "NOTE"].map(
                      (act) => (
                        <button
                          key={act}
                          type="button"
                          onClick={() =>
                            void adminFetch(
                              `/admin/users/${selectedUserId}/action`,
                              {
                                method: "POST",
                                body: JSON.stringify({
                                  action: act,
                                  reason: actionReason || `Admin action: ${act}`,
                                }),
                              },
                            )
                              .then(() => {
                                setNotice(`Action ${act} applied and audited.`);
                                return openUserDetail(selectedUserId);
                              })
                              .catch((e) => setError(e.message))
                          }
                          className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-semibold text-foreground hover:border-accent"
                        >
                          {act}
                        </button>
                      ),
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <select
                      value={roleToAssign}
                      onChange={(e) => setRoleToAssign(e.target.value)}
                      className="rounded-lg border border-border bg-surface-muted px-3 py-1.5"
                    >
                      {[
                        "USER",
                        "VERIFIED_USER",
                        "MODERATOR",
                        "PROBLEM_SETTER",
                        "REVIEWER",
                        "ADMIN",
                        "SUPER_ADMIN",
                      ].map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        void adminFetch(`/admin/users/${selectedUserId}/roles`, {
                          method: "POST",
                          body: JSON.stringify({
                            roleCode: roleToAssign,
                            assign: true,
                            reason: actionReason || "Role assignment",
                          }),
                        })
                          .then(() => {
                            setNotice(`Role ${roleToAssign} assigned.`);
                            return openUserDetail(selectedUserId);
                          })
                          .catch((e) => setError(e.message))
                      }
                      className="rounded-lg bg-accent px-3 py-1.5 font-semibold text-accent-foreground"
                    >
                      Assign Role
                    </button>
                  </div>
                </div>
              )}

              {userDetailTab !== "overview" && userDetailTab !== "actions" && (
                <pre className="max-h-72 overflow-auto rounded-lg bg-surface-muted p-3 text-[11px] text-foreground">
                  {JSON.stringify(userDetail, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      {section === "roles" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h1 className="text-xl font-bold text-foreground">
              Admin &amp; Platform Roles
            </h1>
            <button
              type="button"
              onClick={() =>
                void adminFetch("/admin/roles/seed", { method: "POST" })
                  .then(() => {
                    setNotice("RBAC role & permission matrix synced.");
                    return loadSection();
                  })
                  .catch((e) => setError(e.message))
              }
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground"
            >
              Sync RBAC Matrix
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {(data?.roles ?? []).map((role: any) => (
              <div
                key={role.id}
                className="rounded-xl border border-border bg-surface p-4 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-foreground">
                    {role.code}
                  </span>
                  <span className="text-muted">
                    {role._count?.users ?? 0} users
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {(role.permissions ?? []).map((rp: any) => (
                    <span
                      key={rp.permission.id}
                      className="rounded bg-surface-muted px-2 py-0.5 text-[11px] text-accent"
                    >
                      {rp.permission.code}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <form
              className="rounded-xl border border-border bg-surface p-4 space-y-3 text-xs"
              onSubmit={(e) => {
                e.preventDefault();
                void adminFetch("/admin/accounts/provision", {
                  method: "POST",
                  body: JSON.stringify({
                    email: provEmail,
                    displayName: provName,
                    password: provPassword,
                    roleCode: provRole,
                  }),
                })
                  .then(() => {
                    setNotice(`Admin provisioned: ${provEmail} (${provRole})`);
                    setProvEmail("");
                    setProvName("");
                    setProvPassword("");
                    return loadSection();
                  })
                  .catch((err) => setError(err.message));
              }}
            >
              <p className="text-sm font-semibold text-foreground">
                Provision New Admin (Super Admin Only)
              </p>
              <input
                type="email"
                required
                placeholder="Admin Email"
                value={provEmail}
                onChange={(e) => setProvEmail(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2"
              />
              <input
                type="text"
                placeholder="Display Name (required for new user)"
                value={provName}
                onChange={(e) => setProvName(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2"
              />
              <input
                type="password"
                placeholder="Password (min 8 chars for new user)"
                value={provPassword}
                onChange={(e) => setProvPassword(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2"
              />
              <select
                value={provRole}
                onChange={(e) => setProvRole(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2"
              >
                {["MODERATOR", "PROBLEM_SETTER", "REVIEWER", "ADMIN", "SUPER_ADMIN"].map(
                  (r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ),
                )}
              </select>
              <button
                type="submit"
                className="rounded-lg bg-accent px-4 py-2 font-semibold text-accent-foreground"
              >
                Create / Promote Admin
              </button>
            </form>

            <form
              className="rounded-xl border border-border bg-surface p-4 space-y-3 text-xs"
              onSubmit={(e) => {
                e.preventDefault();
                void adminFetch(`/admin/accounts/${emailTargetId}/email`, {
                  method: "PATCH",
                  body: JSON.stringify({ email: emailNewVal }),
                })
                  .then(() => {
                    setNotice(`Login email updated to ${emailNewVal}`);
                    setEmailTargetId("");
                    setEmailNewVal("");
                  })
                  .catch((err) => setError(err.message));
              }}
            >
              <p className="text-sm font-semibold text-foreground">
                Change Admin Login Email (Super Admin Only)
              </p>
              <input
                type="text"
                required
                placeholder="Target User ID (UUID from Users list)"
                value={emailTargetId}
                onChange={(e) => setEmailTargetId(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2"
              />
              <input
                type="email"
                required
                placeholder="New Login Email"
                value={emailNewVal}
                onChange={(e) => setEmailNewVal(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2"
              />
              <button
                type="submit"
                className="rounded-lg border border-border bg-surface-muted px-4 py-2 font-semibold text-foreground hover:border-accent"
              >
                Update Login Email
              </button>
            </form>
          </div>
        </div>
      )}

      {section === "permissions" && (() => {
        const rolesList = (data?.roles ?? []) as Array<{
          id: string;
          code: string;
          permissions: Array<{ permission: { id: string; code: string } }>;
        }>;
        const allPermCodes = Array.from(
          new Set(
            rolesList.flatMap((r) =>
              (r.permissions ?? []).map((p) => p.permission.code),
            ),
          ),
        ).sort();

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h1 className="text-xl font-bold text-foreground">
                  Granular Permission Matrix
                </h1>
                <p className="text-xs text-muted">
                  Click any cell (except locked SUPER_ADMIN) to grant or revoke a permission.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-surface">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-surface-muted text-muted">
                  <tr>
                    <th className="p-3">Permission Code</th>
                    {rolesList.map((r) => (
                      <th key={r.id} className="p-3 text-center">
                        {r.code}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {allPermCodes.map((permCode) => (
                    <tr key={permCode}>
                      <td className="p-3 font-mono font-medium text-foreground">
                        {permCode}
                      </td>
                      {rolesList.map((role) => {
                        const granted = (role.permissions ?? []).some(
                          (rp) => rp.permission.code === permCode,
                        );
                        const locked = role.code === "SUPER_ADMIN";
                        return (
                          <td key={`${role.id}-${permCode}`} className="p-2 text-center">
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() =>
                                void adminFetch(
                                  `/admin/roles/${role.code}/permissions`,
                                  {
                                    method: "POST",
                                    body: JSON.stringify({
                                      permissionCode: permCode,
                                      grant: !granted,
                                    }),
                                  },
                                )
                                  .then(() => {
                                    setNotice(
                                      `${!granted ? "Granted" : "Revoked"} ${permCode} on ${role.code}`,
                                    );
                                    return loadSection();
                                  })
                                  .catch((e) => setError(e.message))
                              }
                              className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                                granted
                                  ? "bg-success/15 text-success"
                                  : "bg-surface-muted text-muted"
                              } ${locked ? "opacity-70 cursor-not-allowed" : "hover:ring-1 hover:ring-accent"}`}
                            >
                              {granted ? "✓ Allowed" : "—"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {section === "submissions" && (
        <div className="space-y-4">
          <h1 className="border-b border-border pb-3 text-xl font-bold text-foreground">
            Submission Management ({data?.total ?? 0})
          </h1>
          <div className="space-y-2">
            {(data?.submissions ?? []).map((s: any) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-foreground">
                    {s.problem?.slug} • {s.verdict} ({s.passedTestCases}/
                    {s.totalTestCases})
                  </p>
                  <p className="text-muted">
                    {s.user?.displayName} • {s.language} •{" "}
                    {new Date(s.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void adminFetch(`/admin/submissions/${s.id}/rejudge`, {
                      method: "POST",
                    })
                      .then(() => setNotice(`Rejudge queued for ${s.id}`))
                      .catch((e) => setError(e.message))
                  }
                  className="rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-medium text-foreground hover:border-accent"
                >
                  Rejudge
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {(section === "reports" || section === "community") && (
        <div className="space-y-4">
          <h1 className="border-b border-border pb-3 text-xl font-bold text-foreground">
            Community Moderation &amp; Report Queue
          </h1>
          {(data?.reports ?? []).length === 0 ? (
            <p className="text-xs text-muted">No moderation reports found.</p>
          ) : (
            <div className="space-y-2.5">
              {(data?.reports ?? []).map((r: any) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-4 text-xs"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      [{r.targetType}] {r.reason}
                    </p>
                    <p className="text-muted">
                      Status: {r.status} •{" "}
                      {new Date(r.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {r.status === "OPEN" && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void adminFetch(`/admin/moderation/reports/${r.id}`, {
                            method: "POST",
                            body: JSON.stringify({ action: "HIDE_CONTENT" }),
                          }).then(() => loadSection())
                        }
                        className="rounded bg-danger px-3 py-1 text-white"
                      >
                        Hide Content
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void adminFetch(`/admin/moderation/reports/${r.id}`, {
                            method: "POST",
                            body: JSON.stringify({ action: "DISMISSED" }),
                          }).then(() => loadSection())
                        }
                        className="rounded border border-border bg-surface-muted px-3 py-1"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === "ai-monitoring" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h1 className="text-xl font-bold text-foreground">
              AI Monitoring &amp; Job Health
            </h1>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                data?.aiConfigured
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              }`}
            >
              {data?.aiConfigured ? "AI Provider Active" : "AI Key Not Set"}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface p-4">
              Total AI Jobs: <strong>{data?.totalJobs ?? 0}</strong>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              Completed: <strong className="text-emerald-600 dark:text-emerald-400">{data?.completedJobs ?? 0}</strong>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              Failed: <strong className="text-red-600 dark:text-red-400">{data?.failedJobs ?? 0}</strong>
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted text-muted">
                <tr>
                  <th className="px-3 py-2">Job ID</th>
                  <th className="px-3 py-2">Provider</th>
                  <th className="px-3 py-2">Model</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Created</th>
                </tr>
              </thead>
              <tbody>
                {(data?.recentJobs ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-muted">
                      No AI jobs recorded yet.
                    </td>
                  </tr>
                ) : (
                  (data?.recentJobs ?? []).map((job: any) => (
                    <tr key={job.id} className="border-b border-border/60">
                      <td className="px-3 py-2 font-mono">{String(job.id).slice(0, 8)}…</td>
                      <td className="px-3 py-2">{job.provider ?? "—"}</td>
                      <td className="px-3 py-2">{job.model ?? "—"}</td>
                      <td className="px-3 py-2 font-semibold">{job.status}</td>
                      <td className="px-3 py-2 text-muted">
                        {job.createdAt ? new Date(job.createdAt).toLocaleString() : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === "test-suites" && (
        <div className="space-y-4">
          <h1 className="border-b border-border pb-3 text-xl font-bold text-foreground">
            Test Suites &amp; Judge Execution
          </h1>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface p-4">
              Total Test Cases: <strong>{data?.totalTestCases ?? 0}</strong>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              Sample Cases: <strong className="text-emerald-600 dark:text-emerald-400">{data?.sampleTestCases ?? 0}</strong>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              Hidden Cases: <strong>{data?.hiddenTestCases ?? 0}</strong>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              AI Test Suites: <strong>{data?.aiTestSuiteCount ?? 0}</strong>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
              Judge Execution Queue Breakdown
            </h2>
            <div className="flex flex-wrap gap-2 text-xs">
              {(data?.executionQueue ?? []).length === 0 ? (
                <span className="text-muted">No execution jobs queued yet.</span>
              ) : (
                (data?.executionQueue ?? []).map((q: any) => (
                  <span
                    key={q.status}
                    className="rounded-full border border-border bg-surface-muted px-3 py-1 font-medium"
                  >
                    {q.status}: <strong>{q.count}</strong>
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted text-muted">
                <tr>
                  <th className="px-3 py-2">Problem</th>
                  <th className="px-3 py-2">Difficulty</th>
                  <th className="px-3 py-2">Test Cases</th>
                  <th className="px-3 py-2">Examples</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {(data?.problemsWithSuites ?? []).map((p: any) => (
                  <tr key={p.id} className="border-b border-border/60">
                    <td className="px-3 py-2 font-medium">
                      <Link href={`/problems/${p.slug}`} className="text-accent hover:underline">
                        {p.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{p.difficulty}</td>
                    <td className="px-3 py-2 font-semibold">{p.testCaseCount}</td>
                    <td className="px-3 py-2">{p.exampleCount}</td>
                    <td className="px-3 py-2">{p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === "reviews" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <h1 className="text-xl font-bold text-foreground">
              Human Review &amp; Publish Gate
            </h1>
            <Link
              href="/admin/problem-review"
              className="rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-foreground"
            >
              Open Full Review Queue →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
            <div className="rounded-xl border border-border bg-surface p-3.5">
              Published: <strong className="text-emerald-600 dark:text-emerald-400">{data?.statusCounts?.PUBLISHED ?? 0}</strong>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3.5">
              In Review: <strong>{data?.statusCounts?.IN_REVIEW ?? 0}</strong>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3.5">
              Approved Gate: <strong>{data?.reviewStatusCounts?.APPROVED ?? 0}</strong>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3.5">
              Drafts: <strong>{data?.statusCounts?.DRAFT ?? 0}</strong>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3.5">
              AI Variants Pending: <strong>{data?.aiPendingCount ?? 0}</strong>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted text-muted">
                <tr>
                  <th className="px-3 py-2">Problem</th>
                  <th className="px-3 py-2">Difficulty</th>
                  <th className="px-3 py-2">Publish Status</th>
                  <th className="px-3 py-2">Review Gate</th>
                  <th className="px-3 py-2">Visibility</th>
                  <th className="px-3 py-2">Published At</th>
                </tr>
              </thead>
              <tbody>
                {(data?.problems ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-muted">
                      No problems found in review gate.
                    </td>
                  </tr>
                ) : (
                  (data?.problems ?? []).map((p: any) => (
                    <tr key={p.id} className="border-b border-border/60">
                      <td className="px-3 py-2 font-medium">
                        <Link href={`/problems/${p.slug}`} className="text-accent hover:underline">
                          {p.title}
                        </Link>
                      </td>
                      <td className="px-3 py-2">{p.difficulty}</td>
                      <td className="px-3 py-2 font-semibold">{p.status}</td>
                      <td className="px-3 py-2">{p.reviewStatus}</td>
                      <td className="px-3 py-2">{p.visibility}</td>
                      <td className="px-3 py-2 text-muted">
                        {p.publishedAt ? new Date(p.publishedAt).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === "announcements" && (
        <div className="space-y-4">
          <h1 className="border-b border-border pb-3 text-xl font-bold text-foreground">
            Platform Announcements
          </h1>
          <form
            className="rounded-xl border border-border bg-surface p-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void adminFetch("/admin/announcements", {
                method: "POST",
                body: JSON.stringify({
                  title: annTitle,
                  content: annContent,
                  audience: annAudience,
                  status: "PUBLISHED",
                }),
              }).then(() => {
                setAnnTitle("");
                setAnnContent("");
                setNotice("Announcement published.");
                return loadSection();
              });
            }}
          >
            <input
              type="text"
              required
              placeholder="Announcement title"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              required
              placeholder="Announcement message"
              value={annContent}
              onChange={(e) => setAnnContent(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <select
                value={annAudience}
                onChange={(e) => setAnnAudience(e.target.value)}
                className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
              >
                <option value="ALL">All Users</option>
                <option value="VERIFIED">Verified Users</option>
                <option value="CONTEST_PARTICIPANTS">Contest Participants</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
              >
                Publish
              </button>
            </div>
          </form>
          <div className="space-y-2">
            {(data?.announcements ?? []).map((a: any) => (
              <div
                key={a.id}
                className="rounded-xl border border-border bg-surface p-4 text-xs"
              >
                <p className="font-semibold text-foreground">{a.title}</p>
                <p className="mt-1 text-muted">{a.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {(section === "audit-logs" || section === "security") && (
        <div className="space-y-4">
          <h1 className="border-b border-border pb-3 text-xl font-bold text-foreground">
            {section === "security" ? "Admin Security Overview" : "Audit Logs"}
          </h1>
          <pre className="max-h-[32rem] overflow-auto rounded-xl border border-border bg-surface p-4 text-xs">
            {JSON.stringify(data, null, 2)}
          </pre>
        </div>
      )}

      {section === "settings" && data && (
        <div className="space-y-4">
          <h1 className="border-b border-border pb-3 text-xl font-bold text-foreground">
            Platform Settings (Super Admin)
          </h1>
          <div className="rounded-xl border border-border bg-surface p-5 space-y-3 text-xs">
            {[
              ["publicRegistrationEnabled", "Allow Public Registration"],
              ["maintenanceMode", "Enable Maintenance Mode"],
              ["contestPublishingEnabled", "Allow Contest Publishing"],
              ["problemAutoPublishBlocked", "Enforce Human Review Publish Gate"],
            ].map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-lg border border-border bg-surface-muted p-3"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(data[key])}
                  onChange={(e) => {
                    const next = { ...data, [key]: e.target.checked };
                    setData(next);
                    void adminFetch("/admin/settings", {
                      method: "PATCH",
                      body: JSON.stringify({ [key]: e.target.checked }),
                    })
                      .then(() => setNotice("Platform setting updated."))
                      .catch((err) => setError(err.message));
                  }}
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
