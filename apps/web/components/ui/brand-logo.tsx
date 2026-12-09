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
      {/* Deep navy squircle base matching SkillDrillCode brand mark */}
      <rect x="2" y="2" width="60" height="60" rx="14" fill="#0B192C" />
      <rect
        x="4.5"
        y="4.5"
        width="55"
        height="55"
        rx="11.5"
        stroke="#22D3EE"
        strokeWidth="2.5"
      />
      {/* Left '<' bracket in cyan */}
      <path
        d="M25 22L13 32L25 42"
        stroke="#22D3EE"
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Center '/' slash in bright cyan-blue */}
      <path
        d="M35 17L25 47"
        stroke="#0EA5E9"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      {/* Right stylized 'S' in electric blue */}
      <path
        d="M49 23.5C49 20.5 46.2 18.5 42.5 18.5C38.6 18.5 36 20.8 36 23.8C36 27 38.7 28.4 42.6 29.8C46.8 31.3 49.5 32.8 49.5 36.8C49.5 40.4 46.4 43 41.8 43C37.7 43 35 40.8 34.4 37.8"
        stroke="#0284C7"
        strokeWidth="4.8"
        strokeLinecap="round"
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
      <BrandMark size={size} className="shrink-0 shadow-sm" />
      <span className="min-w-0 leading-none">
        <span className="block truncate text-[15.5px] font-bold tracking-[-0.025em] text-foreground">
          Skill<span className="font-bold text-[#0284C7] dark:text-sky-400">Drill</span>
          <span className="font-extrabold text-[#08738a] dark:text-cyan-400">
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
