"use client";

import {
  createContext,
  useContext,
  useId,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "./cn";

type TabsContextValue = {
  baseId: string;
  activeValue: string;
  setActiveValue: (value: string) => void;
  ariaLabel: string;
};

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs() {
  const value = useContext(TabsContext);

  if (!value) {
    throw new Error("Tabs components must be inside <Tabs>.");
  }

  return value;
}

function makeId(baseId: string, value: string, suffix: string) {
  const safeValue = value.replace(/[^a-zA-Z0-9_-]/g, "-");
  return `${baseId}-${safeValue}-${suffix}`;
}

export function Tabs({
  defaultValue,
  value,
  onValueChange,
  children,
  className,
  ariaLabel = "Tabs",
}: {
  defaultValue: string;
  value?: string;
  onValueChange?: (value: string) => void;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  const baseId = useId();
  const [internalValue, setInternalValue] = useState(defaultValue);
  const activeValue = value ?? internalValue;

  function setActiveValue(nextValue: string) {
    if (value === undefined) {
      setInternalValue(nextValue);
    }

    onValueChange?.(nextValue);
  }

  return (
    <TabsContext.Provider
      value={{ baseId, activeValue, setActiveValue, ariaLabel }}
    >
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  const tabs = useTabs();

  return (
    <div
      {...props}
      role="tablist"
      aria-label={tabs.ariaLabel}
      className={cn(
        "flex min-w-0 gap-1 overflow-x-auto border-b border-border",
        className,
      )}
    />
  );
}

export function TabsTrigger({
  value,
  children,
  className,
  disabled = false,
}: {
  value: string;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const tabs = useTabs();
  const selected = tabs.activeValue === value;
  const triggerId = makeId(tabs.baseId, value, "tab");
  const panelId = makeId(tabs.baseId, value, "panel");

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const controls = Array.from(
      event.currentTarget
        .closest('[role="tablist"]')
        ?.querySelectorAll<HTMLButtonElement>(
          '[role="tab"]:not(:disabled)',
        ) ?? [],
    );

    const currentIndex = controls.indexOf(event.currentTarget);
    let nextIndex: number | undefined;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % controls.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + controls.length) % controls.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = controls.length - 1;
    }

    if (nextIndex !== undefined && controls.length > 0) {
      event.preventDefault();
      controls[nextIndex]?.focus();
      controls[nextIndex]?.click();
    }
  }

  return (
    <button
      type="button"
      role="tab"
      id={triggerId}
      aria-controls={panelId}
      aria-selected={selected}
      tabIndex={selected ? 0 : -1}
      disabled={disabled}
      onClick={() => tabs.setActiveValue(value)}
      onKeyDown={handleKeyDown}
      className={cn(
        "relative min-h-11 shrink-0 border-b-2 px-3 text-sm font-medium transition-colors",
        "focus-visible:outline-offset-[-3px]",
        selected
          ? "border-accent text-accent"
          : "border-transparent text-muted hover:text-foreground",
        "disabled:opacity-50",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function TabsContent({
  value,
  children,
  className,
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  const tabs = useTabs();
  const panelId = makeId(tabs.baseId, value, "panel");
  const triggerId = makeId(tabs.baseId, value, "tab");

  return (
    <div
      role="tabpanel"
      id={panelId}
      aria-labelledby={triggerId}
      tabIndex={0}
      hidden={tabs.activeValue !== value}
      className={cn(
        "min-w-0 focus-visible:outline-offset-[-2px]",
        className,
      )}
    >
      {children}
    </div>
  );
}