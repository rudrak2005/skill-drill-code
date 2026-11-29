export const INTEGRITY_VERSION = "day83-84-integrity-v1";

export type PolicyScope = "PRACTICE" | "CONTEST" | "ASSESSMENT";

export interface DefaultPolicySpec {
  scope: PolicyScope;
  allowCopy: boolean;
  allowPaste: boolean;
  blockExternalPaste: boolean;
  visibleNotice: string;
}

export const DEFAULT_INTEGRITY_POLICIES: DefaultPolicySpec[] = [
  {
    scope: "PRACTICE",
    allowCopy: true,
    allowPaste: true,
    blockExternalPaste: false,
    visibleNotice:
      "Practice Mode: Copy & paste are enabled. Large external pastes are logged for self-review.",
  },
  {
    scope: "CONTEST",
    allowCopy: true,
    allowPaste: true,
    blockExternalPaste: true,
    visibleNotice:
      "Contest Mode: External paste is restricted and clipboard/focus events are audited.",
  },
  {
    scope: "ASSESSMENT",
    allowCopy: false,
    allowPaste: false,
    blockExternalPaste: true,
    visibleNotice:
      "Assessment Mode: Copy & paste are disabled. Tab switches and focus losses are recorded.",
  },
];

export function computeTokenSimilarity(codeA: string, codeB: string): number {
  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, " ")
        .split(/\s+/)
        .filter((t) => t.length > 1),
    );

  const setA = tokenize(codeA);
  const setB = tokenize(codeB);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? Math.round((intersection / union) * 100) : 0;
}

export interface DetectedSignal {
  signalType:
    | "CODE_SIMILARITY"
    | "TIMING_ANOMALY"
    | "MULTI_ACCOUNT_SIGNAL"
    | "SUSPICIOUS_PATTERN";
  confidenceScore: number;
  evidence: Record<string, unknown>;
}

export function analyzeAntiCheatSignals(input: {
  code: string;
  compareCode?: string;
  solveSeconds: number;
  tabSwitches: number;
  pasteEvents: number;
  sharedIpAccounts: number;
}): DetectedSignal[] {
  const signals: DetectedSignal[] = [];

  if (input.compareCode?.trim()) {
    const similarity = computeTokenSimilarity(input.code, input.compareCode);
    if (similarity >= 75) {
      signals.push({
        signalType: "CODE_SIMILARITY",
        confidenceScore: similarity,
        evidence: { similarityPercent: similarity, threshold: 75 },
      });
    }
  }

  if (input.solveSeconds > 0 && input.solveSeconds < 15 && input.code.length > 80) {
    signals.push({
      signalType: "TIMING_ANOMALY",
      confidenceScore: 88,
      evidence: { solveSeconds: input.solveSeconds, codeLength: input.code.length },
    });
  }

  if (input.sharedIpAccounts > 1) {
    signals.push({
      signalType: "MULTI_ACCOUNT_SIGNAL",
      confidenceScore: Math.min(98, 60 + input.sharedIpAccounts * 15),
      evidence: { sharedIpAccounts: input.sharedIpAccounts },
    });
  }

  if (input.tabSwitches >= 5 || (input.tabSwitches >= 3 && input.pasteEvents >= 2)) {
    signals.push({
      signalType: "SUSPICIOUS_PATTERN",
      confidenceScore: Math.min(95, 50 + input.tabSwitches * 6 + input.pasteEvents * 10),
      evidence: { tabSwitches: input.tabSwitches, pasteEvents: input.pasteEvents },
    });
  }

  return signals;
}
