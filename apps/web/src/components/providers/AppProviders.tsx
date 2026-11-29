"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { webEnv } from "@/lib/env";

type RuntimeContextValue = {
  productName: "SkillDrillCode";
  apiBaseUrl: string;
};

const RuntimeContext = createContext<RuntimeContextValue | null>(null);

export function AppProviders({ children }: { children: ReactNode }) {
  const value = useMemo<RuntimeContextValue>(
    () => ({
      productName: "SkillDrillCode",
      apiBaseUrl: webEnv.apiBaseUrl,
    }),
    [],
  );

  return (
    <RuntimeContext.Provider value={value}>{children}</RuntimeContext.Provider>
  );
}

export function useRuntime() {
  const context = useContext(RuntimeContext);

  if (!context) {
    throw new Error("useRuntime must be used inside AppProviders.");
  }

  return context;
}
