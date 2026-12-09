"use client";

import { useEffect, useState } from "react";

function checkIsDark(): boolean {
  if (typeof document === "undefined") return false;
  return (
    document.documentElement.classList.contains("dark") ||
    document.documentElement.dataset.theme === "dark"
  );
}

export function useIsDarkTheme(): boolean {
  const [isDark, setIsDark] = useState<boolean>(checkIsDark);

  useEffect(() => {
    const readTheme = () => checkIsDark();

    setIsDark(readTheme());

    const observer = new MutationObserver(() => {
      setIsDark(readTheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  return isDark;
}
