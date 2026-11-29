"use client";

import { useState } from "react";
import type {
  ProfileHeaderData,
  ProfilePrivacySettings,
} from "./profile-types";

interface ProfileEditModalProps {
  header: ProfileHeaderData;
  privacy: ProfilePrivacySettings;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}

export function ProfileEditModal({
  header,
  privacy,
  onClose,
  onSave,
}: ProfileEditModalProps) {
  const [displayName, setDisplayName] = useState(header.displayName);
  const [username, setUsername] = useState(header.username);
  const [avatarUrl, setAvatarUrl] = useState(header.avatarUrl ?? "");
  const [bio, setBio] = useState(header.bio ?? "");
  const [headlineRole, setHeadlineRole] = useState(header.headlineRole ?? "");
  const [college, setCollege] = useState(header.college ?? "");
  const [location, setLocation] = useState(header.location ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(header.websiteUrl ?? "");
  const [githubUrl, setGithubUrl] = useState(header.githubUrl ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(header.linkedinUrl ?? "");
  const [codeforcesUrl, setCodeforcesUrl] = useState(
    header.otherLinks?.find((l) => l.label.toLowerCase() === "codeforces")
      ?.url ?? "",
  );

  const [isPublic, setIsPublic] = useState(privacy.isPublic);
  const [showActivity, setShowActivity] = useState(privacy.showActivity);
  const [showContests, setShowContests] = useState(privacy.showContests);
  const [showAchievements, setShowAchievements] = useState(
    privacy.showAchievements,
  );
  const [showSocialLinks, setShowSocialLinks] = useState(
    privacy.showSocialLinks,
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const handlePasswordChange = async () => {
    setPwError(null);
    setPwMessage(null);
    if (!currentPassword || newPassword.length < 8) {
      setPwError("Enter current password and a new password (min 8 chars).");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New password and confirmation do not match.");
      return;
    }

    setPwBusy(true);
    try {
      const apiBase = (
        process.env.NEXT_PUBLIC_API_BASE_URL ??
        (process.env.NODE_ENV === "development"
          ? "http://localhost:4000/api/v1"
          : "")
      ).replace(/\/+$/, "");

      const res = await fetch(`${apiBase}/settings/security/password`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          raw?.error?.message || raw?.message || "Failed to update password.",
        );
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMessage("Password updated successfully.");
    } catch (err) {
      setPwError(
        err instanceof Error ? err.message : "Unable to update password.",
      );
    } finally {
      setPwBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const otherLinks = codeforcesUrl.trim()
        ? [{ label: "Codeforces", url: codeforcesUrl.trim() }]
        : [];
      await onSave({
        displayName,
        username,
        avatarUrl,
        bio,
        headlineRole,
        college,
        location,
        websiteUrl,
        githubUrl,
        linkedinUrl,
        otherLinks,
        isPublic,
        showActivity,
        showContests,
        showAchievements,
        showSocialLinks,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save profile changes.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit Profile and Privacy Settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface-solid p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground">
            Edit Profile &amp; Privacy
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border bg-surface-muted px-2.5 py-1 text-xs text-muted hover:text-foreground"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-muted">
                Full Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted">
                SkillDrillCode Handle (@username)
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted">
              Avatar Image URL
            </label>
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Competitive programmer & backend engineer..."
              className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-muted">
                Role / Education
              </label>
              <input
                type="text"
                value={headlineRole}
                onChange={(e) => setHeadlineRole(e.target.value)}
                placeholder="B.Tech CSE / SDE"
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted">
                College / University
              </label>
              <input
                type="text"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="India"
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-muted">
                Personal Website
              </label>
              <input
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted">
                GitHub URL
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted">
                LinkedIn URL
              </label>
              <input
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted">
                Codeforces / Other Platform URL
              </label>
              <input
                type="url"
                value={codeforcesUrl}
                onChange={(e) => setCodeforcesUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Privacy Controls
            </p>
            <div className="grid gap-2 sm:grid-cols-2 text-xs text-foreground">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                Public Profile Visibility
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showActivity}
                  onChange={(e) => setShowActivity(e.target.checked)}
                />
                Show Activity &amp; Heatmap
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showContests}
                  onChange={(e) => setShowContests(e.target.checked)}
                />
                Show Contest History
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showAchievements}
                  onChange={(e) => setShowAchievements(e.target.checked)}
                />
                Show Achievements
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showSocialLinks}
                  onChange={(e) => setShowSocialLinks(e.target.checked)}
                />
                Show Social Links
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Change Password
            </p>
            {pwError && (
              <div className="rounded border border-danger/40 bg-danger/10 px-3 py-1.5 text-xs text-danger">
                {pwError}
              </div>
            )}
            {pwMessage && (
              <div className="rounded border border-success/40 bg-success/10 px-3 py-1.5 text-xs text-success">
                {pwMessage}
              </div>
            )}
            <div className="grid gap-2.5 sm:grid-cols-3">
              <input
                type="password"
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
              />
              <input
                type="password"
                placeholder="New password (8+ chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
              />
              <input
                type="password"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
              />
            </div>
            <button
              type="button"
              disabled={pwBusy}
              onClick={() => void handlePasswordChange()}
              className="rounded-lg border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-foreground hover:border-accent disabled:opacity-50"
            >
              {pwBusy ? "Updating..." : "Update Password"}
            </button>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border bg-surface-muted px-4 py-2 text-xs font-medium text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
