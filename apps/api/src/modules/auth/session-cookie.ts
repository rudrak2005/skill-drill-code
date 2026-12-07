import type { Response } from "express";
import type { IssuedSession } from "./auth.service.js";

export function sessionCookieName(): string {
  return process.env.NODE_ENV === "production"
    ? "__Host-algoarena_session"
    : "algoarena_session";
}

export function setSessionCookie(
  response: Response,
  session: Pick<IssuedSession, "rawToken" | "expiresAt">,
): void {
  const isProd = process.env.NODE_ENV === "production";
  response.cookie(sessionCookieName(), session.rawToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
    expires: session.expiresAt,
  });
}

export function clearSessionCookie(response: Response): void {
  const isProd = process.env.NODE_ENV === "production";
  response.clearCookie(sessionCookieName(), {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  });
}