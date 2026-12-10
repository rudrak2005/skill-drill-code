import { createHmac, timingSafeEqual } from "node:crypto";
import { INTERNAL_AUTH_MAX_CLOCK_SKEW_SECONDS } from "./constants.js";

export interface InternalAuthHeaders {
  authorization: string;
  "x-aaei-timestamp": string;
  "x-aaei-signature": string;
}

export function computeInternalRequestSignature(
  secret: string,
  timestampSeconds: string,
  rawBody: string,
): string {
  return createHmac("sha256", secret)
    .update(`${timestampSeconds}.${rawBody}`)
    .digest("hex");
}

export function buildInternalAuthHeaders(
  secret: string,
  rawBody: string,
  nowMs = Date.now(),
): InternalAuthHeaders {
  const timestampSeconds = String(Math.floor(nowMs / 1000));
  const signature = computeInternalRequestSignature(
    secret,
    timestampSeconds,
    rawBody,
  );
  return {
    authorization: `Bearer ${secret}`,
    "x-aaei-timestamp": timestampSeconds,
    "x-aaei-signature": signature,
  };
}

function safeEqualUtf8(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  if (aBuf.length !== bBuf.length) {
    return false;
  }
  return timingSafeEqual(aBuf, bBuf);
}

export function verifyInternalAuthSignature(params: {
  secret: string;
  authorizationHeader?: string;
  timestampHeader?: string;
  signatureHeader?: string;
  rawBody: string;
  nowMs?: number;
  maxClockSkewSeconds?: number;
}): { ok: true } | { ok: false; reason: string } {
  const { secret, authorizationHeader, timestampHeader, signatureHeader, rawBody } =
    params;

  if (!secret) {
    return { ok: false, reason: "Runner shared secret is not configured." };
  }

  const expectedAuth = `Bearer ${secret}`;
  if (!authorizationHeader || !safeEqualUtf8(authorizationHeader, expectedAuth)) {
    return { ok: false, reason: "Invalid bearer token." };
  }

  if (!timestampHeader || !/^\d+$/.test(timestampHeader)) {
    return { ok: false, reason: "Invalid or missing X-AAEI-Timestamp." };
  }

  const timestampSec = Number(timestampHeader);
  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  const skewLimit =
    params.maxClockSkewSeconds ?? INTERNAL_AUTH_MAX_CLOCK_SKEW_SECONDS;

  if (Math.abs(nowSec - timestampSec) > skewLimit) {
    return { ok: false, reason: "Request timestamp outside replay window." };
  }

  const expectedSig = computeInternalRequestSignature(
    secret,
    timestampHeader,
    rawBody,
  );
  if (!signatureHeader || !safeEqualUtf8(signatureHeader, expectedSig)) {
    return { ok: false, reason: "Invalid HMAC signature." };
  }

  return { ok: true };
}
