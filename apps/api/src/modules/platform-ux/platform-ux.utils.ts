export const PLATFORM_UX_VERSION = "2026-11-27-day85-87";

export interface ProctoringPolicyPreset {
  id: "standard_practice" | "timed_contest" | "strict_assessment";
  label: string;
  requireFullscreen: boolean;
  trackFocus: boolean;
  maxBlurWarnings: number;
  autoFlagThreshold: number;
  transparencyNotice: string;
}

export const PROCTORING_POLICY_PRESETS: ProctoringPolicyPreset[] = [
  {
    id: "standard_practice",
    label: "Standard Practice (Transparent)",
    requireFullscreen: false,
    trackFocus: true,
    maxBlurWarnings: 5,
    autoFlagThreshold: 8,
    transparencyNotice:
      "Focus-switch timestamps are logged locally for your session review. No webcam, microphone, or screen recording is used.",
  },
  {
    id: "timed_contest",
    label: "Timed Contest",
    requireFullscreen: true,
    trackFocus: true,
    maxBlurWarnings: 3,
    autoFlagThreshold: 5,
    transparencyNotice:
      "Fullscreen mode is recommended and tab/window focus changes are recorded transparently in your proctoring log.",
  },
  {
    id: "strict_assessment",
    label: "Strict Assessment",
    requireFullscreen: true,
    trackFocus: true,
    maxBlurWarnings: 2,
    autoFlagThreshold: 3,
    transparencyNotice:
      "Fullscreen enforcement and focus-loss tracking are active with explicit consent. All policy triggers are visible to you in real time.",
  },
];

export interface ProctoringFocusEvent {
  type: string;
  at: string;
  detail?: string;
}

export function evaluateProctoringPolicy(params: {
  focusEvents: ProctoringFocusEvent[];
  requireFullscreen: boolean;
  trackFocus: boolean;
  presetId?: string;
}) {
  const preset =
    PROCTORING_POLICY_PRESETS.find((item) => item.id === params.presetId) ??
    PROCTORING_POLICY_PRESETS[0];

  const blurCount = params.focusEvents.filter(
    (event) => event.type === "window_blur" || event.type === "tab_hidden",
  ).length;
  const fullscreenExits = params.focusEvents.filter(
    (event) => event.type === "fullscreen_exit",
  ).length;
  const totalAlerts = blurCount + fullscreenExits;

  let policyStatus: "compliant" | "warning" | "flagged" = "compliant";
  if (totalAlerts >= preset.autoFlagThreshold) {
    policyStatus = "flagged";
  } else if (totalAlerts >= preset.maxBlurWarnings) {
    policyStatus = "warning";
  }

  const recommendations: string[] = [];
  if (params.requireFullscreen && fullscreenExits > 0) {
    recommendations.push("Return to fullscreen mode to stay compliant with the active policy.");
  }
  if (params.trackFocus && blurCount > 0) {
    recommendations.push("Keep the assessment tab focused to avoid additional policy warnings.");
  }
  if (recommendations.length === 0) {
    recommendations.push("Session is compliant with all active proctoring rules.");
  }

  return {
    presetId: preset.id,
    presetLabel: preset.label,
    blurCount,
    fullscreenExits,
    totalAlerts,
    maxBlurWarnings: preset.maxBlurWarnings,
    autoFlagThreshold: preset.autoFlagThreshold,
    policyStatus,
    recommendations,
  };
}

export const NOTIFICATION_CHANNELS = ["in_app", "email", "push"] as const;
export const NOTIFICATION_CATEGORIES = [
  "challenge",
  "contest",
  "assessment",
  "system",
] as const;

export const DEFAULT_REMINDER_TEMPLATES = [
  {
    id: "daily-challenge",
    category: "challenge",
    channel: "in_app",
    title: "Daily Coding Challenge Reminder",
    message: "Your daily SkillDrillCode problem is ready. Keep your streak alive!",
  },
  {
    id: "weekly-contest",
    category: "contest",
    channel: "push",
    title: "Weekly Contest Starting Soon",
    message: "Weekly Rated Contest opens in 30 minutes. Warm up in the workspace.",
  },
  {
    id: "skill-assessment",
    category: "assessment",
    channel: "email",
    title: "Scheduled Skill Assessment Window",
    message: "Your timed coding assessment window is open. Review proctoring consent before starting.",
  },
];

export function normalizeChannel(channel?: string): string {
  const value = (channel ?? "in_app").trim().toLowerCase();
  return (NOTIFICATION_CHANNELS as readonly string[]).includes(value)
    ? value
    : "in_app";
}

export function normalizeCategory(category?: string): string {
  const value = (category ?? "challenge").trim().toLowerCase();
  return (NOTIFICATION_CATEGORIES as readonly string[]).includes(value)
    ? value
    : "challenge";
}

export const VOICE_SPEED_MIN = 0.75;
export const VOICE_SPEED_MAX = 2.0;

export function clampVoiceRate(rate?: number): number {
  if (typeof rate !== "number" || Number.isNaN(rate)) {
    return 1.0;
  }
  return Math.min(VOICE_SPEED_MAX, Math.max(VOICE_SPEED_MIN, Number(rate.toFixed(2))));
}

export function buildDeterministicVoiceScript(topic: string, text: string): string {
  const cleanTopic = (topic || "SkillDrillCode Problem").trim();
  const cleanedText = (text || "")
    .replace(/```[\s\S]*?```/g, " Code block omitted for audio clarity. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[#*_>-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleanedText) {
    return `Reading ${cleanTopic}. No additional problem text was provided. Use the playback speed controls to adjust narration pace.`;
  }

  return `Audio overview for ${cleanTopic}. ${cleanedText}`;
}

export interface AccessibilityFinding {
  id: string;
  rule: string;
  severity: "pass" | "info" | "warning";
  status: string;
  recommendation: string;
}

export function runDeterministicAccessibilityAudit(params: {
  routePath: string;
  highContrast: boolean;
  screenReaderMode: boolean;
  voiceRate: number;
  keyboardOnlyMode?: boolean;
}) {
  const findings: AccessibilityFinding[] = [
    {
      id: "wcag-keyboard-nav",
      rule: "WCAG 2.1.1 Keyboard Navigation",
      severity: params.keyboardOnlyMode === false ? "warning" : "pass",
      status:
        params.keyboardOnlyMode === false
          ? "Keyboard-only mode disabled"
          : "Keyboard focus order and tab stops active",
      recommendation:
        params.keyboardOnlyMode === false
          ? "Enable keyboard focus ring highlighting for mouse-free navigation."
          : "All interactive controls remain reachable via Tab and Enter.",
    },
    {
      id: "wcag-contrast",
      rule: "WCAG 1.4.3 Contrast (Minimum)",
      severity: params.highContrast ? "pass" : "info",
      status: params.highContrast
        ? "High-contrast mode active (>= 7:1 target)"
        : "Standard dark theme contrast active",
      recommendation: params.highContrast
        ? "High-contrast borders and text tokens are enabled."
        : "Toggle High Contrast if you prefer sharper borders and brighter foreground text.",
    },
    {
      id: "wcag-screen-reader",
      rule: "WCAG 4.1.2 Name, Role, Value & Live Regions",
      severity: params.screenReaderMode ? "pass" : "info",
      status: params.screenReaderMode
        ? "Screen-reader announcements & ARIA live regions prioritized"
        : "Standard semantic landmarks active",
      recommendation: params.screenReaderMode
        ? "ARIA live polite announcements are active for state changes."
        : "Enable Screen Reader Mode for verbose ARIA status announcements.",
    },
    {
      id: "voice-playback-rate",
      rule: "Voice Read-Aloud Pace Control",
      severity: "pass",
      status: `Playback speed calibrated at ${clampVoiceRate(params.voiceRate)}x`,
      recommendation: "Supports 0.75x to 2.0x speech synthesis rate.",
    },
  ];

  let score = 84;
  if (params.highContrast) score += 6;
  if (params.screenReaderMode) score += 6;
  if (params.keyboardOnlyMode !== false) score += 4;
  score = Math.min(100, score);

  return {
    routePath: params.routePath || "/accessibility",
    score,
    findings,
  };
}
