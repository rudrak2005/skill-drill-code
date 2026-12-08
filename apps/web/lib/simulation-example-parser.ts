export interface ParsedSimulationExample {
  sampleInput: string;
  sampleOutput: string;
  explanation: string | null;
}

/**
 * Extracts copyable stdin lines, expected output, and optional explanation
 * from Simulation Arena's exampleText + inputFormat strings.
 */
export function parseSimulationExample(
  exampleText: string,
  inputFormat = "",
): ParsedSimulationExample {
  const raw = exampleText.trim();
  if (!raw) {
    return { sampleInput: "", sampleOutput: "", explanation: null };
  }

  let inputPart = raw;
  let outputPart = "";
  let explanation: string | null = null;

  const arrowIdx = raw.lastIndexOf("->");
  if (arrowIdx !== -1) {
    inputPart = raw.slice(0, arrowIdx).trim();
    const rhs = raw.slice(arrowIdx + 2).trim();
    const parenMatch = rhs.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    if (parenMatch) {
      outputPart = parenMatch[1].trim();
      explanation = parenMatch[2].trim();
    } else {
      outputPart = rhs;
    }
  }

  const lines: string[] = [];
  const line1Scalars: string[] = [];
  const segments = inputPart
    .split(/,(?![^()]*\))/)
    .map((s) => s.trim())
    .filter(Boolean);

  const lowerInp = inputFormat.toLowerCase();
  const expectsLine1N = /^line 1:\s*n\.(?:\s|$)/i.test(lowerInp);

  for (const seg of segments) {
    // Pattern: "key = val1 val2 ..." or "key=val"
    const eqMatch = seg.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    if (eqMatch) {
      const key = eqMatch[1];
      const val = eqMatch[2].replace(/\s*\([^)]*\)\s*/g, "").trim();
      const tokens = val.split(/\s+/).filter(Boolean);

      const isArrayOrMulti =
        tokens.length > 1 ||
        /^(weights|arr|heights|drains|costs|arrivals|readings|usage|sales|words|queries|log)$/i.test(
          key,
        );

      if (isArrayOrMulti) {
        if (line1Scalars.length > 0) {
          lines.push(line1Scalars.join(" "));
          line1Scalars.length = 0;
        }
        lines.push(val);
      } else {
        line1Scalars.push(val);
        if (expectsLine1N && key.toLowerCase() === "n") {
          lines.push(line1Scalars.join(" "));
          line1Scalars.length = 0;
        }
      }
      continue;
    }

    // Fallback: push segment as-is if it looks like data
    if (line1Scalars.length > 0) {
      lines.push(line1Scalars.join(" "));
      line1Scalars.length = 0;
    }
    lines.push(seg);
  }

  if (line1Scalars.length > 0) {
    lines.unshift(line1Scalars.join(" "));
  }

  return {
    sampleInput: lines.join("\n").trim(),
    sampleOutput: outputPart,
    explanation,
  };
}

/**
 * Splits dense problem statements into readable 2-sentence paragraphs
 * and normalizes spacing/punctuation for clarity.
 */
export function splitReadableParagraphs(text: string): string[] {
  const normalized = text
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .trim();

  if (!normalized) return [];

  const sentences = normalized.match(/[^.!?]+[.!?]+(?:\s|$)/g);
  if (!sentences || sentences.length <= 2) {
    return [normalized];
  }

  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    const chunk = sentences
      .slice(i, i + 2)
      .map((s) => s.trim())
      .join(" ");
    if (chunk) paragraphs.push(chunk);
  }
  return paragraphs;
}

/**
 * Formats "Line 1: ... Line 2: ..." into separate readable lines.
 */
export function splitInputLines(text: string): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  return cleaned
    .split(/(?=\b(?:Line \d+|Next [^:]+):)/i)
    .map((s) => s.trim())
    .filter(Boolean);
}
