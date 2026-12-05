export interface CookieConsentState {
  necessary: true;
  analytics: boolean;
  updatedAt: string;
}

const CONSENT_STORAGE_KEY = "sdc_cookie_consent_v1";
export const CONSENT_UPDATED_EVENT = "sdc:consent-updated";
export const CONSENT_OPEN_EVENT = "sdc:consent-open";

const PII_KEYS = new Set([
  "email",
  "password",
  "token",
  "secret",
  "code",
  "sourceCode",
  "phone",
]);

export function readCookieConsent(): CookieConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (typeof parsed.analytics !== "boolean") return null;
    return {
      necessary: true,
      analytics: parsed.analytics,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCookieConsent(analytics: boolean): CookieConsentState {
  const next: CookieConsentState = {
    necessary: true,
    analytics,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    window.dispatchEvent(new CustomEvent(CONSENT_UPDATED_EVENT, { detail: next }));
  }
  return next;
}

export function openCookiePreferences(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT));
  }
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackEvent(
  eventName:
    | "page_view"
    | "sign_up"
    | "login"
    | "form_start"
    | "form_submit"
    | "generate_lead"
    | "contact_success"
    | "primary_cta_click",
  params?: Record<string, string | number | boolean>,
): void {
  if (typeof window === "undefined") return;
  const consent = readCookieConsent();
  if (!consent?.analytics || typeof window.gtag !== "function") return;

  const safeParams: Record<string, string | number | boolean> = {};
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (!PII_KEYS.has(k)) {
        safeParams[k] = v;
      }
    }
  }
  window.gtag("event", eventName, safeParams);
}
