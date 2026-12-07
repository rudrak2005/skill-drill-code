const SUPERSCRIPTS: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
};

function toSuperscript(exp: number): string {
  return String(exp)
    .split("")
    .map((ch) => SUPERSCRIPTS[ch] ?? ch)
    .join("");
}

/**
 * Converts large powers of 10 (e.g. 100000, 1000000000, 1000000000000000000)
 * and caret notation (10^18) into clean superscript powers like 10⁵, 10⁹, 10¹⁸.
 */
export function formatPowersOfTen(text: string): string {
  if (!text) return text;
  return text
    .replace(/\b1(0{4,})\b/g, (_m, zeros: string) => `10${toSuperscript(zeros.length)}`)
    .replace(/\b10\^(\d{1,3})\b/g, (_m, exp: string) => `10${toSuperscript(Number(exp))}`);
}
