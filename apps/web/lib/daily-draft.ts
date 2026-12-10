function getLocalDayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function readDailyDraft(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { code?: unknown; date?: unknown };
    if (typeof parsed.code === "string" && parsed.date === getLocalDayKey()) {
      return parsed.code;
    }
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage or JSON errors.
  }
  return null;
}

export function writeDailyDraft(key: string, code: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      key,
      JSON.stringify({ code, date: getLocalDayKey() }),
    );
  } catch {
    // Ignore quota errors.
  }
}

export function clearDailyDraft(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors.
  }
}
