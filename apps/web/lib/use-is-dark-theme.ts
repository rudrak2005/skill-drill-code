"use client";

import { useEffect, useState } from "react";

export function useIsDarkTheme(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== "undefined"
      ? document.documentElement.dataset.theme === "dark"
      : false,
  );

  useEffect(() => {
    const readTheme = () =>
      document.documentElement.dataset.theme === "dark";

    setIsDark(readTheme());

    const observer = new MutationObserver(() => {
      setIsDark(readTheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  return isDark;
}
