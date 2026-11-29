import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { getPrismaClient } from "@algoarenaai/database";
import { AiProviderClient } from "../ai-gateway/ai-provider.client.js";
import {
  DEFAULT_REMINDER_TEMPLATES,
  PLATFORM_UX_VERSION,
  PROCTORING_POLICY_PRESETS,
  ProctoringFocusEvent,
  buildDeterministicVoiceScript,
  clampVoiceRate,
  evaluateProctoringPolicy,
  normalizeCategory,
  normalizeChannel,
  runDeterministicAccessibilityAudit,
} from "./platform-ux.utils.js";

@Injectable()
export class PlatformUxService {
  private readonly prisma = getPrismaClient();

  constructor(
    @Optional()
    @Inject(AiProviderClient)
    private readonly aiClient?: AiProviderClient,
  ) {}

  // ---------------- DAY 85: ADVANCED PROCTORING ----------------

  async getProctoringOverview(userId: string) {
    const sessions = await this.prisma.proctoringSession.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 15,
    });

    return {
      version: PLATFORM_UX_VERSION,
      presets: PROCTORING_POLICY_PRESETS,
      sessions: sessions.map((session) => {
        const events = Array.isArray(session.focusEventsJson)
          ? (session.focusEventsJson as unknown as ProctoringFocusEvent[])
          : [];
        return {
          ...session,
          policyEvaluation: evaluateProctoringPolicy({
            focusEvents: events,
            requireFullscreen: session.requireFullscreen,
            trackFocus: session.trackFocus,
          }),
        };
      }),
    };
  }

  async startProctoringSession(
    userId: string,
    body: {
      assessmentRef?: string;
      consentGiven?: boolean;
      requireFullscreen?: boolean;
      trackFocus?: boolean;
      presetId?: string;
    },
  ) {
    if (!body?.consentGiven) {
      throw new BadRequestException(
        "Explicit proctoring consent is required before starting a monitored session.",
      );
    }

    const preset =
      PROCTORING_POLICY_PRESETS.find((item) => item.id === body.presetId) ??
      PROCTORING_POLICY_PRESETS[0];

    const requireFullscreen =
      typeof body.requireFullscreen === "boolean"
        ? body.requireFullscreen
        : preset.requireFullscreen;
    const trackFocus =
      typeof body.trackFocus === "boolean" ? body.trackFocus : preset.trackFocus;

    const session = await this.prisma.proctoringSession.create({
      data: {
        userId,
        assessmentRef: (body.assessmentRef || "Practice Assessment").trim().slice(0, 120),
        consentGiven: true,
        requireFullscreen,
        trackFocus,
        transparencyNotice: preset.transparencyNotice,
        focusEventsJson: [],
        status: "active",
      },
    });

    return {
      session,
      policyEvaluation: evaluateProctoringPolicy({
        focusEvents: [],
        requireFullscreen,
        trackFocus,
        presetId: preset.id,
      }),
    };
  }

  async recordFocusEvent(
    userId: string,
    sessionId: string,
    body: { type?: string; detail?: string; presetId?: string },
  ) {
    const existing = await this.prisma.proctoringSession.findFirst({
      where: { id: sessionId, userId },
    });
    if (!existing) {
      throw new NotFoundException("Proctoring session not found.");
    }

    const currentEvents = Array.isArray(existing.focusEventsJson)
      ? ([...existing.focusEventsJson] as unknown as ProctoringFocusEvent[])
      : [];

    const nextEvent: ProctoringFocusEvent = {
      type: (body.type || "window_blur").trim().slice(0, 64),
      at: new Date().toISOString(),
      detail: body.detail?.trim().slice(0, 200),
    };
    const updatedEvents = [...currentEvents, nextEvent].slice(-50);

    const policyEvaluation = evaluateProctoringPolicy({
      focusEvents: updatedEvents,
      requireFullscreen: existing.requireFullscreen,
      trackFocus: existing.trackFocus,
      presetId: body.presetId,
    });

    const nextStatus =
      existing.status === "completed"
        ? "completed"
        : policyEvaluation.policyStatus === "flagged"
          ? "flagged"
          : policyEvaluation.policyStatus === "warning"
            ? "warning"
            : "active";

    const session = await this.prisma.proctoringSession.update({
      where: { id: existing.id },
      data: {
        focusEventsJson: updatedEvents as unknown as object,
        status: nextStatus,
      },
    });

    return {
      session,
      policyEvaluation,
    };
  }

  async endProctoringSession(userId: string, sessionId: string) {
    const existing = await this.prisma.proctoringSession.findFirst({
      where: { id: sessionId, userId },
    });
    if (!existing) {
      throw new NotFoundException("Proctoring session not found.");
    }

    const session = await this.prisma.proctoringSession.update({
      where: { id: existing.id },
      data: { status: "completed" },
    });

    const events = Array.isArray(session.focusEventsJson)
      ? (session.focusEventsJson as unknown as ProctoringFocusEvent[])
      : [];

    return {
      session,
      policyEvaluation: evaluateProctoringPolicy({
        focusEvents: events,
        requireFullscreen: session.requireFullscreen,
        trackFocus: session.trackFocus,
      }),
    };
  }

  // ---------------- DAY 86: NOTIFICATIONS ----------------

  private async ensureNotificationPreference(userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        inAppEnabled: true,
        emailEnabled: true,
        pushEnabled: false,
        remindersEnabled: true,
      },
    });
  }

  async getNotificationsOverview(userId: string) {
    const preferences = await this.ensureNotificationPreference(userId);
    const notifications = await this.prisma.userNotification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    const unreadCount = notifications.filter((item) => !item.isRead).length;

    return {
      version: PLATFORM_UX_VERSION,
      preferences,
      notifications,
      unreadCount,
      reminderTemplates: DEFAULT_REMINDER_TEMPLATES,
    };
  }

  async updateNotificationPreferences(
    userId: string,
    body: {
      inAppEnabled?: boolean;
      emailEnabled?: boolean;
      pushEnabled?: boolean;
      remindersEnabled?: boolean;
    },
  ) {
    const existing = await this.ensureNotificationPreference(userId);
    const preferences = await this.prisma.notificationPreference.update({
      where: { userId },
      data: {
        inAppEnabled:
          typeof body.inAppEnabled === "boolean"
            ? body.inAppEnabled
            : existing.inAppEnabled,
        emailEnabled:
          typeof body.emailEnabled === "boolean"
            ? body.emailEnabled
            : existing.emailEnabled,
        pushEnabled:
          typeof body.pushEnabled === "boolean"
            ? body.pushEnabled
            : existing.pushEnabled,
        remindersEnabled:
          typeof body.remindersEnabled === "boolean"
            ? body.remindersEnabled
            : existing.remindersEnabled,
      },
    });
    return { preferences };
  }

  async createNotificationOrReminder(
    userId: string,
    body: {
      channel?: string;
      category?: string;
      title?: string;
      message?: string;
      scheduledFor?: string;
    },
  ) {
    const title = (body.title || "").trim();
    const message = (body.message || "").trim();
    if (!title || !message) {
      throw new BadRequestException("Notification title and message are required.");
    }

    const channel = normalizeChannel(body.channel);
    const category = normalizeCategory(body.category);
    const scheduledDate = body.scheduledFor ? new Date(body.scheduledFor) : null;
    if (scheduledDate && Number.isNaN(scheduledDate.getTime())) {
      throw new BadRequestException("Invalid scheduledFor timestamp.");
    }

    const preferences = await this.ensureNotificationPreference(userId);
    const notification = await this.prisma.userNotification.create({
      data: {
        userId,
        channel,
        category,
        title: title.slice(0, 140),
        message: message.slice(0, 600),
        isRead: false,
        scheduledFor: scheduledDate,
      },
    });

    return {
      notification,
      preferences,
    };
  }

  async markNotificationRead(userId: string, notificationId: string) {
    const existing = await this.prisma.userNotification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!existing) {
      throw new NotFoundException("Notification not found.");
    }

    const notification = await this.prisma.userNotification.update({
      where: { id: existing.id },
      data: { isRead: true },
    });
    return { notification };
  }

  async markAllNotificationsRead(userId: string) {
    const result = await this.prisma.userNotification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { updatedCount: result.count };
  }

  // ---------------- DAY 87: ACCESSIBILITY + VOICE ----------------

  async getAccessibilityOverview(userId: string) {
    const audits = await this.prisma.accessibilityAuditRecord.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    const latest = audits[0];
    return {
      version: PLATFORM_UX_VERSION,
      aiConfigured: Boolean(this.aiClient?.getRuntimeMetadata?.().configured),
      currentSettings: {
        voiceRate: latest?.voiceRate ?? 1.0,
        highContrast: latest?.highContrast ?? false,
        screenReaderMode: latest?.screenReaderMode ?? false,
      },
      audits,
    };
  }

  async generateVoiceReadAloud(
    _userId: string,
    body: { topic?: string; text?: string; voiceRate?: number },
  ) {
    const topic = (body.topic || "SkillDrillCode Problem").trim().slice(0, 120);
    const rawText = (body.text || "").trim().slice(0, 3000);
    const voiceRate = clampVoiceRate(body.voiceRate);

    const fallbackScript = buildDeterministicVoiceScript(topic, rawText);
    const configured = Boolean(this.aiClient?.getRuntimeMetadata?.().configured);

    if (configured && this.aiClient && rawText.length > 0) {
      try {
        const aiResult = await this.aiClient.complete(
          "You are an accessibility voice narrator for a coding platform. Convert technical problem statements or notes into a clear, concise, screen-reader-friendly spoken script in 2-5 sentences without markdown symbols.",
          `Topic: ${topic}\nContent:\n${rawText}`,
          260,
        );
        if (aiResult.output?.trim()) {
          return {
            script: aiResult.output.trim(),
            voiceRate,
            provider: aiResult.provider,
            aiPowered: true,
          };
        }
      } catch {
        // Fall back to deterministic narration cleanly
      }
    }

    return {
      script: fallbackScript,
      voiceRate,
      provider: "deterministic-voice-formatter",
      aiPowered: false,
    };
  }

  async runAccessibilityAudit(
    userId: string,
    body: {
      routePath?: string;
      highContrast?: boolean;
      screenReaderMode?: boolean;
      voiceRate?: number;
      keyboardOnlyMode?: boolean;
    },
  ) {
    const routePath = (body.routePath || "/accessibility").trim().slice(0, 120);
    const highContrast = Boolean(body.highContrast);
    const screenReaderMode = Boolean(body.screenReaderMode);
    const voiceRate = clampVoiceRate(body.voiceRate);

    const deterministic = runDeterministicAccessibilityAudit({
      routePath,
      highContrast,
      screenReaderMode,
      voiceRate,
      keyboardOnlyMode: body.keyboardOnlyMode,
    });

    let aiSummary =
      "All baseline keyboard navigation, focus visibility, ARIA live regions, and voice rate controls were verified.";
    let provider = "deterministic-wcag-auditor";

    const configured = Boolean(this.aiClient?.getRuntimeMetadata?.().configured);
    if (configured && this.aiClient) {
      try {
        const aiResult = await this.aiClient.complete(
          "You are a WCAG 2.1 AA accessibility auditor. Provide a concise 2-sentence actionable summary for the given UI state.",
          `Route: ${routePath}\nScore: ${deterministic.score}/100\nHighContrast: ${highContrast}\nScreenReaderMode: ${screenReaderMode}\nVoiceRate: ${voiceRate}x`,
          160,
        );
        if (aiResult.output?.trim()) {
          aiSummary = aiResult.output.trim();
          provider = aiResult.provider;
        }
      } catch {
        // Keep deterministic summary
      }
    }

    const record = await this.prisma.accessibilityAuditRecord.create({
      data: {
        userId,
        routePath: deterministic.routePath,
        score: deterministic.score,
        findingsJson: deterministic.findings as unknown as object,
        voiceRate,
        highContrast,
        screenReaderMode,
      },
    });

    return {
      record,
      findings: deterministic.findings,
      aiSummary,
      provider,
    };
  }
}
