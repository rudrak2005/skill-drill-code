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
          x1="48"
          y1="32"
          x2="464"
          y2="480"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="55%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1d4ed8" />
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
          <stop offset="100%" stopColor="#dbeafe" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="120" fill="url(#brand-sdc-bg)" />
      <rect
        x="22"
        y="22"
        width="468"
        height="468"
        rx="102"
        stroke="#ffffff"
        strokeOpacity="0.18"
        strokeWidth="4"
      />
      <path
        d="M158 176L88 256L158 336"
        stroke="#ffffff"
        strokeWidth="34"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M354 176L424 256L354 336"
        stroke="#ffffff"
        strokeWidth="34"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M278 122L206 260H264L234 390L314 244H256L278 122Z"
        fill="url(#brand-sdc-bolt)"
        stroke="#ffffff"
        strokeWidth="10"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogo({
  size = 36,
  subtitle,
  className = "",
}: {
  size?: number;
  subtitle?: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-2.5 ${className}`}>
      <BrandMark size={size} className="shrink-0 rounded-xl shadow-xs" />
      <span className="min-w-0">
        <span className="block truncate text-[16px] font-bold tracking-tight text-foreground">
          SkillDrill<span className="text-accent">Code</span>
        </span>
        {subtitle && (
          <span className="mt-0.5 block text-[9px] font-medium uppercase tracking-[0.19em] text-muted">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
