"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { Tooltip } from "./tooltip";
import { cn } from "./cn";
import { formatCodeDocument, type FormattableLanguage } from "../../lib/format-code";

export interface MonacoEditorActionHost {
  getAction?: (id: string) => { isSupported?: () => boolean; run: () => Promise<void> | void } | null;
  getValue?: () => string;
}

interface FormatDocumentButtonProps {
  value: string;
  language: FormattableLanguage;
  onFormat: (formatted: string) => void;
  editorRef?: React.RefObject<MonacoEditorActionHost | null>;
  disabled?: boolean;
  label?: string;
  showLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function FormatDocumentButton({
  value,
  language,
  onFormat,
  editorRef,
  disabled = false,
  label = "Format",
  showLabel = false,
  size = "sm",
  className,
}: FormatDocumentButtonProps) {
  const [formatted, setFormatted] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleFormat() {
    if (disabled) return;
    try {
      const editor = editorRef?.current;
      const monacoFormat = editor?.getAction?.("editor.action.formatDocument");
      if (monacoFormat && (monacoFormat.isSupported ? monacoFormat.isSupported() : true)) {
        await monacoFormat.run();
      } else {
        const next = formatCodeDocument(value, language);
        if (next !== value) {
          onFormat(next);
        }
      }
      setFormatted(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => setFormatted(false), 1800);
    } catch {
      const next = formatCodeDocument(value, language);
      if (next !== value) {
        onFormat(next);
      }
    }
  }

  return (
    <Tooltip label={formatted ? "Formatted!" : "Format Document"}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => void handleFormat()}
        aria-label={formatted ? "Formatted document" : "Format document"}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface-solid font-medium text-foreground transition hover:border-border-strong hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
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
          name={formatted ? "check" : "wand"}
          size={size === "sm" ? 13 : 15}
          className={formatted ? "text-success" : "text-muted"}
        />
        {showLabel && <span>{formatted ? "Formatted" : label}</span>}
      </button>
    </Tooltip>
  );
}
