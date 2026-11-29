
"use client";

import Link from "next/link";
import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

import { authRequest } from "../../lib/auth-api";
import { BrandMark } from "../ui/brand-logo";
import { Button } from "../ui/button";
import { Icon } from "../ui/icons";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from "../ui/primitives";

export type AuthMode =
  | "login"
  | "register"
  | "forgot-password"
  | "reset-password"
  | "verify-email";

const copy: Record<
  AuthMode,
  { title: string; description: string; button: string }
> = {
  login: {
    title: "Welcome back",
    description: "Sign in to continue your learning journey.",
    button: "Sign in",
  },
  register: {
    title: "Create your account",
    description: "Start building your coding skills with SkillDrillCode.",
    button: "Create account",
  },
  "forgot-password": {
    title: "Forgot your password?",
    description: "Enter your email to request a secure reset link.",
    button: "Send reset instructions",
  },
  "reset-password": {
    title: "Reset your password",
    description: "Choose a new password for your account.",
    button: "Update password",
  },
  "verify-email": {
    title: "Verify your email",
    description: "Confirm your email address before signing in.",
    button: "Verify email",
  },
};

function AuthLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="font-medium text-accent underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}

function getSafeNextPath(
  requestedPath: string | null,
): string | null {
  if (
    !requestedPath ||
    !requestedPath.startsWith("/") ||
    requestedPath.startsWith("//") ||
    requestedPath.startsWith("/\\")
  ) {
    return null;
  }

  try {
    const destination = new URL(
      requestedPath,
      window.location.origin,
    );

    if (destination.origin !== window.location.origin) {
      return null;
    }

    const forbiddenPaths = new Set([
      "/login",
      "/register",
      "/onboarding",
    ]);

    if (forbiddenPaths.has(destination.pathname)) {
      return null;
    }

    return (
      destination.pathname +
      destination.search +
      destination.hash
    );
  } catch {
    return null;
  }
}

function isConfiguredAdmin(email: string): boolean {
  const adminEmails = (
    process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? ""
  )
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  return adminEmails.includes(email.trim().toLowerCase());
}

function buildUsernameFromNameAndEmail(
  displayName: string,
  email: string,
): string {
  const firstWord = (displayName.trim().split(/\s+/)[0] ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const fullClean = displayName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const namePrefix =
    (firstWord.length >= 3 ? firstWord : fullClean).slice(0, 6) || "coder";

  const cleanEmail = email.trim().toLowerCase();
  const emailDigits = (cleanEmail.split("@")[0] ?? "").replace(/[^0-9]/g, "");
  let threeDigits = emailDigits.slice(0, 3);
  if (threeDigits.length < 3 && cleanEmail.length > 0) {
    let hash = 0;
    for (let i = 0; i < cleanEmail.length; i += 1) {
      hash = (hash * 31 + cleanEmail.charCodeAt(i)) % 900;
    }
    threeDigits = String(100 + hash);
  }

  return threeDigits ? `${namePrefix}${threeDigits}` : namePrefix;
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (
      mode !== "verify-email" &&
      mode !== "reset-password"
    ) {
      return;
    }

    const params = new URLSearchParams(
      window.location.search,
    );

    // Read the URL token when the authentication mode changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(params.get("token") ?? "");
  }, [mode]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (busy) {
      return;
    }

    setError("");
    setSuccess("");
    setBusy(true);

    try {
      if (mode === "register") {
        const result = await authRequest<{
          message: string;
        }>("/auth/register", {
          body: {
            displayName: displayName.trim(),
            username: username.trim().replace(/^@+/, "").toLowerCase(),
            email: email.trim(),
            password,
          },
        });

        setSuccess(result.message);
      } else if (mode === "login") {
        await authRequest<{ user?: unknown; message?: string }>(
          "/auth/login",
          {
            body: {
              identifier: email.trim(),
              password,
            },
          },
        );

        if (isConfiguredAdmin(email)) {
          router.replace("/admin/problems");
          router.refresh();
          return;
        }

        const onboarding = await authRequest<{
          completed: boolean;
        }>("/onboarding", {
          method: "GET",
        });

        const params = new URLSearchParams(
          window.location.search,
        );

        const safeRequestedPath = getSafeNextPath(
          params.get("next"),
        );

        const destination = onboarding.completed
          ? safeRequestedPath ?? "/home"
          : "/onboarding";

        router.replace(destination);
        router.refresh();
      } else if (mode === "forgot-password") {
        const result = await authRequest<{
          message: string;
        }>("/auth/forgot-password", {
          body: {
            email: email.trim(),
          },
        });

        setSuccess(result.message);
      } else if (mode === "reset-password") {
        const result = await authRequest<{
          message: string;
        }>("/auth/reset-password", {
          body: {
            token,
            newPassword: password,
          },
        });

        setSuccess(result.message);
        setPassword("");
      } else if (mode === "verify-email") {
        const result = await authRequest<{
          message: string;
        }>("/auth/verify-email", {
          body: { token },
        });

        setSuccess(result.message);
        setToken("");
      }
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const needsEmail =
    mode === "register" ||
    mode === "login" ||
    mode === "forgot-password";

  const needsPassword =
    mode === "register" ||
    mode === "login" ||
    mode === "reset-password";

  const needsToken =
    mode === "verify-email" ||
    mode === "reset-password";

  return (
    <div className="space-y-5">
      <div className="text-center">
        <Link
          href="/"
          aria-label="SkillDrillCode home"
          className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl shadow-soft"
        >
          <BrandMark size={56} className="rounded-2xl" />
        </Link>

        <Badge variant="info">SKILLDRILLCODE</Badge>

        <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
          {copy[mode].title}
        </h1>

        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
          {copy[mode].description}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{copy[mode].button}</CardTitle>
        </CardHeader>

        <CardContent>
          <form
            className="grid gap-4"
            onSubmit={handleSubmit}
          >
            {mode === "register" && (
              <>
                <label className="grid gap-2 text-sm font-medium">
                  Display name

                  <Input
                    value={displayName}
                    onChange={(event) => {
                      const nextName = event.target.value;
                      setDisplayName(nextName);
                      if (!usernameEdited) {
                        setUsername(
                          buildUsernameFromNameAndEmail(nextName, email),
                        );
                      }
                    }}
                    autoComplete="name"
                    minLength={2}
                    maxLength={100}
                    required
                    placeholder="Your name"
                  />
                </label>

                <label className="grid gap-2 text-sm font-medium">
                  <span className="flex items-center justify-between gap-2">
                    <span>Username</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUsernameEdited(false);
                        setUsername(
                          buildUsernameFromNameAndEmail(displayName, email),
                        );
                      }}
                      className="text-xs font-medium text-accent hover:underline"
                    >
                      Auto-fill from name &amp; email
                    </button>
                  </span>

                  <Input
                    value={username}
                    onChange={(event) => {
                      setUsernameEdited(true);
                      setUsername(event.target.value);
                    }}
                    autoComplete="username"
                    minLength={3}
                    maxLength={30}
                    pattern="[@a-zA-Z0-9_-]+"
                    required
                    placeholder="e.g. rudraksh_7068"
                  />
                </label>
              </>
            )}

            {needsEmail && (
              <label className="grid gap-2 text-sm font-medium">
                {mode === "login" ? "Email or Username" : "Email address"}

                <Input
                  type={mode === "login" ? "text" : "email"}
                  value={email}
                  onChange={(event) => {
                    const nextEmail = event.target.value;
                    setEmail(nextEmail);
                    if (mode === "register" && !usernameEdited) {
                      setUsername(
                        buildUsernameFromNameAndEmail(displayName, nextEmail),
                      );
                    }
                  }}
                  autoComplete={mode === "login" ? "username" : "email"}
                  maxLength={254}
                  required
                  placeholder={
                    mode === "login"
                      ? "you@example.com or @username"
                      : "you@example.com"
                  }
                />
              </label>
            )}

            {needsToken && (
              <label className="grid gap-2 text-sm font-medium">
                Verification/reset token

                <Input
                  value={token}
                  onChange={(event) =>
                    setToken(event.target.value)
                  }
                  autoComplete="off"
                  required
                  minLength={32}
                  maxLength={256}
                  placeholder="Token from your email link"
                />

                <span className="text-xs font-normal leading-5 text-muted">
                  If you opened the link from your email, the token
                  should already be filled in. The link is not
                  consumed until you submit this form.
                </span>
              </label>
            )}

            {needsPassword && (
              <label className="grid gap-2 text-sm font-medium">
                {mode === "reset-password"
                  ? "New password"
                  : "Password"}

                <span className="relative block">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) =>
                      setPassword(event.target.value)
                    }
                    autoComplete={
                      mode === "login"
                        ? "current-password"
                        : "new-password"
                    }
                    minLength={mode === "login" ? 1 : 12}
                    maxLength={128}
                    required
                    className="pr-12"
                    placeholder={
                      mode === "login"
                        ? "Enter your password"
                        : "At least 12 characters"
                    }
                  />

                  <button
                    type="button"
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                    aria-pressed={showPassword}
                    onClick={() =>
                      setShowPassword((value) => !value)
                    }
                    className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-surface-muted"
                  >
                    <span className="text-xs font-medium">
                      {showPassword ? "Hide" : "Show"}
                    </span>
                  </button>
                </span>
              </label>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm leading-5 text-rose-800"
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm leading-5 text-emerald-800"
              >
                {success}
              </div>
            )}

            <Button
              type="submit"
              disabled={busy}
              className="mt-1 w-full"
            >
              {busy ? "Please wait..." : copy[mode].button}
              {!busy && <Icon name="arrow-right" size={16} />}
            </Button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
            {mode === "login" && (
              <>
                <AuthLink href="/register">
                  Create an account
                </AuthLink>

                <AuthLink href="/forgot-password">
                  Forgot password?
                </AuthLink>
              </>
            )}

            {mode === "register" && (
              <span>
                Already registered?{" "}
                <AuthLink href="/login">Sign in</AuthLink>
              </span>
            )}

            {(mode === "forgot-password" ||
              mode === "reset-password" ||
              mode === "verify-email") && (
              <AuthLink href="/login">
                Back to sign in
              </AuthLink>
            )}
          </div>

          {mode === "register" && (
            <p className="mt-5 text-xs leading-5 text-muted">
              By creating an account, you agree to follow the
              platform&apos;s terms and community guidelines.
            </p>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-xs leading-5 text-muted">
        Your account credentials are sent to the SkillDrillCode API
        over the configured connection. Passwords are never stored
        as plain text.
      </p>
    </div>
  );
}
