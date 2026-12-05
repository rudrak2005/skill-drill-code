"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  CONSENT_UPDATED_EVENT,
  readCookieConsent,
  trackEvent,
  type CookieConsentState,
} from "../../lib/consent-analytics";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";

export function GoogleAnalytics() {
  const pathname = usePathname();
  const [analyticsAllowed, setAnalyticsAllowed] = useState(false);
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    const syncConsent = () => {
      const current = readCookieConsent();
      setAnalyticsAllowed(Boolean(current?.analytics));
    };
    syncConsent();

    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<CookieConsentState>).detail;
      setAnalyticsAllowed(Boolean(detail?.analytics));
    };

    window.addEventListener(CONSENT_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(CONSENT_UPDATED_EVENT, onUpdate);
  }, []);

  useEffect(() => {
    if (!GA_MEASUREMENT_ID || !analyticsAllowed) return;
    if (lastTrackedPath.current === pathname) return;
    lastTrackedPath.current = pathname;
    trackEvent("page_view", { page_path: pathname });
  }, [analyticsAllowed, pathname]);

  if (!GA_MEASUREMENT_ID || !analyticsAllowed) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`}
        strategy="afterInteractive"
      />
      <Script id="sdc-ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${GA_MEASUREMENT_ID}', { anonymize_ip: true, send_page_view: false });
        `}
      </Script>
    </>
  );
}
