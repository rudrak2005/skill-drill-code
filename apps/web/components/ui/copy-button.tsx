"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { Tooltip } from "./tooltip";
import { cn } from "./cn";

interface CopyButtonProps {
  value: string;
  label?: string;
  showLabel?: boolean;
  ariaLabel?: string;
  size?: "sm" | "md";
  className?: string;
}

export function CopyButton({
  value,
  label,
  showLabel = false,
  ariaLabel,
  size = "sm",
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const resolvedAriaLabel = copied
    ? "Copied"
    : ariaLabel || (label ? label : "Copy to clipboard");

  return (
    <Tooltip label={copied ? "Copied!" : resolvedAriaLabel}>
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={resolvedAriaLabel}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface-solid font-medium text-foreground transition hover:border-border-strong hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          showLabel
            ? size === "sm"
              ? "px-2.5 py-1 text-[11px]"
              : "px-3 py-1.5 text-xs"
            : size === "sm"
              ? "size-7 p-0"
              : "size-8 p-0",
          className,
        )}
      >
        <Icon
          name={copied ? "check" : "copy"}
          size={size === "sm" ? 13 : 15}
          className={copied ? "text-success" : "text-muted"}
        />
        {showLabel && (label || copied) && (
          <span>{copied ? "Copied" : label}</span>
        )}
      </button>
    </Tooltip>
  );
}
