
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
 const [otpStep, setOtpStep] = useState(false);
 const [otp, setOtp] = useState("");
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

 useEffect(() => {
 const params = new URLSearchParams(window.location.search);
 const oauthError = params.get("error");
 const handoff = params.get("google_handoff");
 if (mode === "login" && params.get("verified") === "1") {
   // eslint-disable-next-line react-hooks/set-state-in-effect
   setSuccess("Email verified. You can now sign in.");
 } else if (mode === "login" && params.get("reset") === "1") {
   setSuccess("Password updated. Please sign in with your new password.");
 }
 if (handoff) {
   setBusy(true);
   authRequest<{ ok: boolean; isNewUser?: boolean }>("/auth/google/exchange", {
     body: { handoff },
   })
     .then((res) => {
       if (res.ok) {
         router.replace(res.isNewUser ? "/onboarding" : "/home");
         router.refresh();
       } else {
         setError("Google Sign-In session expired. Please try again.");
       }
     })
     .catch(() => {
       setError("Google Sign-In could not be completed. Please try again.");
     })
     .finally(() => setBusy(false));
   return;
 }
 if (oauthError === "google_not_configured") {
   // eslint-disable-next-line react-hooks/set-state-in-effect
   setError("Google Sign-In needs GOOGLE_CLIENT_ID configured in .env on the API server.");
 } else if (oauthError === "google_auth_failed") {
   setError("Google Sign-In could not be completed. Please try again.");
 }
 }, [router]);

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
 if (!otpStep) {
 await authRequest<{
 message: string;
 }>("/auth/register", {
 body: {
 displayName: displayName.trim(),
 username: username.trim().replace(/^@+/, "").toLowerCase(),
 email: email.trim(),
 password,
 },
 });

 setOtpStep(true);
 setOtp("");
 setSuccess("If the address can be registered, a 6-digit verification OTP has been sent to your email.");
 } else {
 const result = await authRequest<{
 message: string;
 }>("/auth/verify-email-otp", {
 body: {
 email: email.trim(),
 otp: otp.trim(),
 },
 });

 setSuccess(result.message);
 router.push("/login?verified=1");
 }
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
 if (!otpStep) {
 await authRequest<{
 message: string;
 }>("/auth/forgot-password", {
 body: {
 email: email.trim(),
 },
 });

 setOtpStep(true);
 setOtp("");
 setPassword("");
 setSuccess("If an eligible account exists, a 6-digit reset OTP has been sent to your email.");
 } else {
 const result = await authRequest<{
 message: string;
 }>("/auth/reset-password-otp", {
 body: {
 email: email.trim(),
 otp: otp.trim(),
 newPassword: password,
 },
 });

 setSuccess(result.message);
 setPassword("");
 router.push("/login?reset=1");
 }
 } else if (mode === "reset-password") {
 if (token.trim().length >= 32) {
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
 } else {
 const result = await authRequest<{
 message: string;
 }>("/auth/reset-password-otp", {
 body: {
 email: email.trim(),
 otp: otp.trim(),
 newPassword: password,
 },
 });

 setSuccess(result.message);
 setPassword("");
 router.push("/login?reset=1");
 }
 } else if (mode === "verify-email") {
 if (token.trim().length >= 32) {
 const result = await authRequest<{
 message: string;
 }>("/auth/verify-email", {
 body: { token },
 });

 setSuccess(result.message);
 setToken("");
 } else {
 const result = await authRequest<{
 message: string;
 }>("/auth/verify-email-otp", {
 body: {
 email: email.trim(),
 otp: otp.trim(),
 },
 });

 setSuccess(result.message);
 router.push("/login?verified=1");
 }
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

 async function handleResendOtp() {
 if (busy || !email.trim()) {
 return;
 }

 setError("");
 setSuccess("");
 setBusy(true);
 try {
 const endpoint =
 mode === "forgot-password" || mode === "reset-password"
 ? "/auth/forgot-password"
 : "/auth/resend-verification";
 await authRequest<{ message: string }>(endpoint, {
 body: { email: email.trim() },
 });
 setSuccess("A new 6-digit OTP has been sent if your account is eligible.");
 } catch (caught: unknown) {
 setError(
 caught instanceof Error
 ? caught.message
 : "Unable to resend OTP. Please try again.",
 );
 } finally {
 setBusy(false);
 }
 }

 const isRegisterOtp = mode === "register" && otpStep;
 const isForgotOtp = mode === "forgot-password" && otpStep;

 const needsEmail =
 (mode === "register" && !otpStep) ||
 mode === "login" ||
 (mode === "forgot-password" && !otpStep) ||
 (mode === "verify-email" && !token.trim()) ||
 (mode === "reset-password" && !token.trim());

 const needsPassword =
 (mode === "register" && !otpStep) ||
 mode === "login" ||
 isForgotOtp ||
 mode === "reset-password";

 const needsToken =
 (mode === "reset-password" || mode === "verify-email") &&
 Boolean(token.trim());

 const needsOtp =
 isRegisterOtp ||
 isForgotOtp ||
 ((mode === "verify-email" || mode === "reset-password") && !token.trim());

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
 <CardTitle>
 {isRegisterOtp
 ? "Verify your email"
 : isForgotOtp
 ? "Reset password"
 : copy[mode].button}
 </CardTitle>
 </CardHeader>

 <CardContent>
 <form
 className="grid gap-4"
 onSubmit={handleSubmit}
 >
 {mode === "register" && !otpStep && (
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
 {mode === "reset-password" || isForgotOtp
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

 {needsOtp && (
 <div className="grid gap-2">
 {(isRegisterOtp || isForgotOtp) && (
 <p className="text-xs leading-5 text-muted">
 Sent to <strong className="text-foreground">{email.trim()}</strong>
 </p>
 )}
 <label className="grid gap-2 text-sm font-medium">
 6-digit verification OTP
 <Input
 value={otp}
 onChange={(event) =>
 setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
 }
 inputMode="numeric"
 pattern="\d{6}"
 autoComplete="one-time-code"
 maxLength={6}
 required
 placeholder="123456"
 className="text-center font-mono text-lg tracking-[0.35em]"
 />
 </label>
 <div className="flex items-center justify-between text-xs text-muted">
 <span>Expires in 15 minutes</span>
 <button
 type="button"
 disabled={busy || !email.trim()}
 onClick={handleResendOtp}
 className="font-medium text-accent hover:underline disabled:opacity-50"
 >
 Resend OTP
 </button>
 </div>
 </div>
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
 {busy
 ? "Please wait..."
 : isRegisterOtp
 ? "Verify OTP"
 : isForgotOtp
 ? "Update password"
 : copy[mode].button}
 {!busy && <Icon name="arrow-right" size={16} />}
 </Button>

 {(mode === "login" || mode === "register") && (
 <div className="pt-2">
 <div className="relative flex items-center py-2">
 <div className="flex-grow border-t border-border" />
 <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-muted">
 or
 </span>
 <div className="flex-grow border-t border-border" />
 </div>
 <button
 type="button"
 disabled={busy}
 onClick={async () => {
   setError("");
   setBusy(true);
   try {
     const res = await authRequest<{ url: string }>("/auth/google/url", {
       method: "GET",
     });
     window.location.href = res.url;
   } catch {
     setError("Unable to start Google Sign-In. Please try again.");
     setBusy(false);
   }
 }}
 className="inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-surface-muted px-4 text-sm font-semibold text-foreground transition hover:border-accent hover:bg-surface disabled:opacity-60"
 >
 <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
 <path
 fill="#4285F4"
 d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
 />
 <path
 fill="#34A853"
 d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
 />
 <path
 fill="#FBBC05"
 d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
 />
 <path
 fill="#EA4335"
 d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
 />
 </svg>
 {mode === "register" ? "Sign up with Google" : "Continue with Google"}
 </button>
 </div>
 )}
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
 </div>
 );
}
