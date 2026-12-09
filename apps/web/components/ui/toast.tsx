"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Icon } from "./icons";
import { cn } from "./cn";

export type ToastVariant = "success" | "error" | "info";

type ToastItem = {
  id: number;
  title: string;
  description?: string;
  variant: ToastVariant;
};

type ToastContextValue = {
  notify: (
    title: string,
    options?: {
      description?: string;
      variant?: ToastVariant;
    },
  ) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);
let nextToastId = 0;

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: number) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(
      () => onDismiss(toast.id),
      4500,
    );

    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const styles: Record<ToastVariant, string> = {
    success: "border-emerald-200",
    error: "border-rose-200",
    info: "border-blue-200",
  };

  const iconNames: Record<ToastVariant, "check" | "alert" | "info"> = {
    success: "check",
    error: "alert",
    info: "info",
  };

  return (
    <div
      role={toast.variant === "error" ? "alert" : "status"}
      className={cn(
        "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-surface-solid p-4 shadow-xl",
        styles[toast.variant],
      )}
    >
      <span className="mt-0.5 text-muted">
        <Icon name={iconNames[toast.variant]} size={18} />
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{toast.title}</p>

        {toast.description && (
          <p className="mt-1 text-sm leading-5 text-muted">
            {toast.description}
          </p>
        )}
      </div>

      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        className="rounded-md p-1 text-muted hover:bg-surface-muted hover:text-foreground"
      >
        <Icon name="x" size={15} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback<ToastContextValue["notify"]>(
    (title, options = {}) => {
      const id = ++nextToastId;

      setToasts((current) => [
        ...current.slice(-3),
        {
          id,
          title,
          description: options.description,
          variant: options.variant ?? "info",
        },
      ]);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}

      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100%-2rem)] flex-col gap-2 sm:bottom-6 sm:right-6 sm:w-auto"
      >
        {toasts.map((toast) => (
          <ToastCard
            key={toast.id}
            toast={toast}
            onDismiss={dismiss}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used inside <ToastProvider>.");
  }

  return context;
}