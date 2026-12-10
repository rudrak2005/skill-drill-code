import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const fontSans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});
import { AppShell } from "../components/layout/app-shell";
import { PwaRegistrar } from "../components/pwa/pwa-registrar";
import { ToastProvider } from "../components/ui/toast";
import { CookieConsentBanner } from "../components/privacy/cookie-consent-banner";
import { GoogleAnalytics } from "../components/analytics/google-analytics";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://code.skill-drill-code.workers.dev"
    : "http://localhost:3000")
).replace(/\/+$/, "");

const GOOGLE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() ||
  "7gtFLo4U0N1fEBsUDVa_M5D_H81ekzpd1YZXWjqYVS8";
const BING_VERIFICATION = process.env.NEXT_PUBLIC_BING_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "SkillDrillCode — Competitive Programming & AI DSA Workspace",
    template: "%s | SkillDrillCode",
  },
  description:
    "An adaptive competitive programming, DSA learning, and AI-powered technical interview preparation workspace.",
  applicationName: "SkillDrillCode",
  alternates: {
    canonical: "/",
  },
  keywords: [
    "competitive programming",
    "DSA",
    "algorithms",
    "coding interview",
    "AI code review",
    "SkillDrillCode",
  ],
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "SkillDrillCode",
    title: "SkillDrillCode — Drill · Code · Grow",
    description:
      "Master algorithms, competitive programming, system design, and technical interviews with AI guidance.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1024,
        height: 416,
        alt: "SkillDrillCode — Drill · Code · Grow",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SkillDrillCode — Drill · Code · Grow",
    description:
      "Competitive programming, DSA practice, and AI interview preparation.",
    images: ["/og-image.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    ...(GOOGLE_VERIFICATION ? { google: GOOGLE_VERIFICATION } : {}),
    ...(BING_VERIFICATION ? { other: { "msvalidate.01": BING_VERIFICATION } } : {}),
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SkillDrillCode",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d12" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "SkillDrillCode",
        url: SITE_URL,
        logo: `${SITE_URL}/icon.svg`,
        description:
          "Adaptive competitive programming, DSA, SQL, DBMS, OOP, and System Design practice workspace.",
      },
      {
        "@type": "WebSite",
        name: "SkillDrillCode",
        url: SITE_URL,
      },
    ],
  };

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${fontSans.variable} ${fontMono.variable}`}
    >
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <ToastProvider>
          <PwaRegistrar />
          <GoogleAnalytics />
          <AppShell>{children}</AppShell>
          <CookieConsentBanner />
        </ToastProvider>
      </body>
    </html>
  );
}