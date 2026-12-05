import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  readCookieConsent,
  saveCookieConsent,
  trackEvent,
} from "./consent-analytics";

describe("consent-analytics", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.gtag = vi.fn();
  });

  it("returns null before consent is saved", () => {
    expect(readCookieConsent()).toBeNull();
  });

  it("does not send analytics events without analytics consent", () => {
    trackEvent("page_view", { page_path: "/problems" });
    expect(window.gtag).not.toHaveBeenCalled();

    saveCookieConsent(false);
    trackEvent("page_view", { page_path: "/problems" });
    expect(window.gtag).not.toHaveBeenCalled();
  });

  it("sends safe analytics events and strips PII when consented", () => {
    saveCookieConsent(true);
    trackEvent("sign_up", {
      method: "email",
      email: "hidden@example.com",
      password: "secret",
    });

    expect(window.gtag).toHaveBeenCalledWith("event", "sign_up", {
      method: "email",
    });
  });
});
