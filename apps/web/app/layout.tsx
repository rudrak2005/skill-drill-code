import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "../components/layout/app-shell";
import { PwaRegistrar } from "../components/pwa/pwa-registrar";
import { ToastProvider } from "../components/ui/toast";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "SkillDrillCode — Competitive Programming & AI DSA Workspace",
    template: "%s | SkillDrillCode",
  },
  description:
    "An adaptive competitive programming, DSA learning, and AI-powered technical interview preparation workspace.",
  applicationName: "SkillDrillCode",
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
  },
  openGraph: {
    type: "website",
    siteName: "SkillDrillCode",
    title: "SkillDrillCode — Think · Code · Grow",
    description:
      "Master algorithms, competitive programming, system design, and technical interviews with AI guidance.",
  },
  twitter: {
    card: "summary",
    title: "SkillDrillCode — Think · Code · Grow",
    description:
      "Competitive programming, DSA practice, and AI interview preparation.",
  },
  robots: {
    index: true,
    follow: true,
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
  themeColor: "#f3f5f9",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ToastProvider>
          <PwaRegistrar />
          <AppShell>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}