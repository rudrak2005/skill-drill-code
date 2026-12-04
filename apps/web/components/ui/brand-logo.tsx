import type { SVGProps } from "react";

export function BrandMark({
  size = 36,
  className = "",
  ...props
}: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <defs>
        <linearGradient
          id="sdc-shell"
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="55%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient
          id="sdc-ribbon-top"
          x1="14"
          y1="14"
          x2="48"
          y2="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
        <linearGradient
          id="sdc-ribbon-bot"
          x1="16"
          y1="30"
          x2="50"
          y2="50"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#60a5fa" />
        </linearGradient>
        <linearGradient
          id="sdc-border"
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.18" />
        </linearGradient>
      </defs>

      {/* Dark slate squircle base for high-contrast natural depth */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#sdc-shell)" />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke="url(#sdc-border)"
        strokeWidth="1.5"
      />

      {/* Upper interlocking code-chevron ribbon (forms top of 'S' + '<' bracket) */}
      <path
        d="M44 17.5C44 15.84 42.66 14.5 41 14.5H27.2C25.9 14.5 24.66 15.05 23.79 16.01L14.9 25.85C13.68 27.2 13.78 29.29 15.12 30.52L22.4 37.2C23.56 38.26 25.37 38.14 26.38 36.93L30.8 31.65L25.6 26.9L31.4 20.5H41C42.66 20.5 44 19.16 44 17.5Z"
        fill="url(#sdc-ribbon-top)"
      />

      {/* Lower interlocking code-chevron ribbon (forms bottom of 'S' + '>' bracket) */}
      <path
        d="M20 46.5C20 48.16 21.34 49.5 23 49.5H36.8C38.1 49.5 39.34 48.95 40.21 47.99L49.1 38.15C50.32 36.8 50.22 34.71 48.88 33.48L41.6 26.8C40.44 25.74 38.63 25.86 37.62 27.07L33.2 32.35L38.4 37.1L32.6 43.5H23C21.34 43.5 20 44.84 20 46.5Z"
        fill="url(#sdc-ribbon-bot)"
      />

      {/* Center precision node */}
      <circle cx="32" cy="32" r="3.4" fill="#ffffff" />
    </svg>
  );
}

export function BrandLogo({
  size = 34,
  subtitle,
  className = "",
}: {
  size?: number;
  subtitle?: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-2.5 ${className}`}>
      <BrandMark size={size} className="shrink-0 shadow-sm" />
      <span className="min-w-0 leading-none">
        <span className="block truncate text-[15.5px] font-bold tracking-[-0.025em] text-foreground">
          SkillDrill
          <span className="bg-gradient-to-r from-accent to-sky-400 bg-clip-text font-extrabold text-transparent">
            Code
          </span>
        </span>
        {subtitle && (
          <span className="mt-1 hidden text-[8.5px] font-semibold uppercase tracking-[0.18em] text-muted sm:block">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
