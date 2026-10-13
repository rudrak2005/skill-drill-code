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
    description: "Start building your coding skills with AlgoArenaAI.",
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

/**
 * Allows only safe, same-origin internal destinations.
 * Auth pages and onboarding are excluded to prevent redirect loops.
 */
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

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (
      mode === "verify-email" ||
      mode === "reset-password"
    ) {
      const params = new URLSearchParams(
        window.location.search,
      );

      setToken(params.get("token") ?? "");
    }
  }, [mode]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (busy) return;

    setError("");
    setSuccess("");
    setBusy(true);

    try {
      if (mode === "register") {
        // Redirect configured admin accounts to the admin dashboard.
const adminEmails = (
  process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? ""
)
  .split(",")
  .map((value) => value.trim().toLowerCase())
  .filter(Boolean);

const normalizedEmail = email.trim().toLowerCase();

if (adminEmails.includes(normalizedEmail)) {
  router.replace("/admin/problems");
  return;
}

// Keep the existing onboarding check below this point
// for non-admin users.
        const result = await authRequest<{
          message: string;
        }>("/auth/register", {
          body: {
            displayName: displayName.trim(),
            email: email.trim(),
            password,
          },
        });

        setSuccess(result.message);
      } else if (mode === "login") {
        // First establish the authenticated session.
        await authRequest("/auth/login", {
          body: {
            email: email.trim(),
            password,
          },
        });

        // Read the authenticated user's saved onboarding state.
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

        // Incomplete users must finish onboarding first.
        // Completed users can continue to a safe internal route.
        const destination = onboarding.completed
          ? safeRequestedPath ?? "/"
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
          body: {
            token,
          },
        });

        setSuccess(result.message);
        setToken("");
      }
    } catch (caught) {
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
          aria-label="AlgoArenaAI home"
          className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground shadow-soft"
        >
          <Icon name="code" size={26} />
        </Link>

        <Badge variant="info">ALGOARENAAI</Badge>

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
              <label className="grid gap-2 text-sm font-medium">
                Display name

                <Input
                  value={displayName}
                  onChange={(event) =>
                    setDisplayName(event.target.value)
                  }
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  required
                  placeholder="Your name"
                />
              </label>
            )}

            {needsEmail && (
              <label className="grid gap-2 text-sm font-medium">
                Email address

                <Input
                  type="email"
                  value={email}
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                  autoComplete="email"
                  maxLength={254}
                  required
                  placeholder="you@example.com"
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
                  If you opened the link from your email,
                  the token should already be filled in.
                  The link is not consumed until you submit
                  this form.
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
                <AuthLink href="/login">
                  Sign in
                </AuthLink>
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
              By creating an account, you agree to follow
              the platform's terms and community guidelines.
            </p>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-xs leading-5 text-muted">
        Your account credentials are sent to the AlgoArenaAI
        API over the configured connection. Passwords are
        never stored as plain text.
      </p>
    </div>
  );
}