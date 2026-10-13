import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "../components/layout/app-shell";
import { ToastProvider } from "../components/ui/toast";

export const metadata: Metadata = {
  title: {
    default: "AlgoArenaAI",
    template: "%s | AlgoArenaAI",
  },
  description:
    "An adaptive coding, learning, and interview preparation workspace.",
  applicationName: "AlgoArenaAI",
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
          <AppShell>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}