import type { NextConfig } from "next";

const defaultApiOrigin =
  process.env.NODE_ENV === "development"
    ? "http://127.0.0.1:4000"
    : "https://skill-drill-code.onrender.com";

const apiOrigin = (
  process.env.API_INTERNAL_URL?.trim() || defaultApiOrigin
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    const isProd = process.env.NODE_ENV === "production";
    let publicApiOrigin = "";
    const configuredApiUrl =
      process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
      process.env.NEXT_PUBLIC_API_URL?.trim() ||
      (isProd ? "https://skill-drill-code.onrender.com" : "");
    if (configuredApiUrl) {
      try {
        publicApiOrigin = new URL(configuredApiUrl).origin;
      } catch {
        publicApiOrigin = "";
      }
    }

    const csp = [
      "default-src 'self'",
      isProd
        ? "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net"
        : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "worker-src 'self' blob:",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https:",
      `connect-src 'self' https://cdn.jsdelivr.net ${publicApiOrigin} ${isProd ? "" : "http://localhost:4000 http://127.0.0.1:4000 ws: wss:"}`.replace(/\s+/g, " ").trim(),
      "frame-ancestors 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      ...(isProd ? ["upgrade-insecure-requests"] : []),
    ].join("; ");

    return [
      {
        source: "/(icon\\.svg|og-image\\.jpg|google3784df3b81a006a5\\.html)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "Content-Security-Policy",
            value: csp,
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
