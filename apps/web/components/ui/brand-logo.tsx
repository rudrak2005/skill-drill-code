import type { SVGProps } from "react";

export function BrandMark({
  size = 36,
  className = "",
  ...props
}: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <defs>
        <linearGradient
          id="brand-sdc-bg"
          x1="32"
          y1="24"
          x2="480"
          y2="488"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="50%" stopColor="#1d4ed8" />
          <stop offset="100%" stopColor="#1e40af" />
        </linearGradient>
        <linearGradient
          id="brand-sdc-ring"
          x1="48"
          y1="48"
          x2="464"
          y2="464"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.12" />
        </linearGradient>
        <linearGradient
          id="brand-sdc-bolt"
          x1="200"
          y1="120"
          x2="312"
          y2="392"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#bfdbfe" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="128" fill="url(#brand-sdc-bg)" />
      <rect
        x="20"
        y="20"
        width="472"
        height="472"
        rx="108"
        stroke="url(#brand-sdc-ring)"
        strokeWidth="6"
      />
      <path
        d="M158 176L92 256L158 336"
        stroke="#ffffff"
        strokeWidth="36"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M354 176L420 256L354 336"
        stroke="#ffffff"
        strokeWidth="36"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M278 122L206 260H264L234 390L314 244H256L278 122Z"
        fill="url(#brand-sdc-bolt)"
        stroke="#ffffff"
        strokeWidth="8"
        strokeLinejoin="round"
      />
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
      <BrandMark size={size} className="shrink-0 rounded-xl shadow-sm ring-1 ring-white/15" />
      <span className="min-w-0 leading-none">
        <span className="block truncate text-[15px] font-extrabold tracking-tight text-foreground">
          SkillDrill
          <span className="bg-gradient-to-r from-accent to-sky-500 bg-clip-text text-transparent">
            Code
          </span>
        </span>
        {subtitle && (
          <span className="mt-1 hidden text-[9px] font-semibold uppercase tracking-[0.15em] text-muted sm:block">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
