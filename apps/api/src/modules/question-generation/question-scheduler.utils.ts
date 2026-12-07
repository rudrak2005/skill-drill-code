import {
  DEFAULT_TIMEZONE,
  NON_DSA_WEEKEND_SUBJECTS,
  type QuestionSubject,
} from "./question-generation.constants.js";

export type SchedulePlanInput = {
  now?: Date;
  timezone?: string;
  weekdayDsaTarget?: number;
  weekendSubjectTarget?: number;
  weekendEngineeringTarget?: number;
  enabledSubjects?: QuestionSubject[];
};

export type ScheduleBatchPlan = {
  batchDate: string;
  dayOfWeekName: string;
  dayType: "WEEKDAY" | "WEEKEND";
  timezone: string;
  idempotencyKey: string;
  targets: Partial<Record<QuestionSubject, number>>;
  totalTargetCount: number;
};

export function resolveLocalDateParts(now: Date, timezone: string): {
  batchDate: string;
  dayOfWeekName: string;
  isWeekend: boolean;
} {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  });
  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const weekday = get("weekday");
  const isWeekend = weekday === "Sat" || weekday === "Sun";
  return {
    batchDate: `${year}-${month}-${day}`,
    dayOfWeekName: weekday,
    isWeekend,
  };
}

export function buildScheduledBatchPlan(input: SchedulePlanInput = {}): ScheduleBatchPlan {
  const timezone = input.timezone?.trim() || DEFAULT_TIMEZONE;
  const now = input.now ?? new Date();
  const { batchDate, dayOfWeekName, isWeekend } = resolveLocalDateParts(now, timezone);
  const dayType: "WEEKDAY" | "WEEKEND" = isWeekend ? "WEEKEND" : "WEEKDAY";

  const targets: Partial<Record<QuestionSubject, number>> = {};

  if (dayType === "WEEKDAY") {
    // Monday to Friday: strictly 2 DSA questions/day (configurable), 0 non-DSA.
    targets.DSA = input.weekdayDsaTarget ?? 2;
  } else {
    // Saturday & Sunday: 1 per enabled non-DSA subject + 1 Engineering Lab, 0 DSA.
    const subjectTarget = input.weekendSubjectTarget ?? 1;
    const subjects = (input.enabledSubjects ?? [...NON_DSA_WEEKEND_SUBJECTS]).filter(
      (s) => s !== "DSA" && s !== "ENGINEERING_LAB",
    );
    for (const subject of subjects) {
      if (subjectTarget > 0) {
        targets[subject] = subjectTarget;
      }
    }
    const engTarget = input.weekendEngineeringTarget ?? 1;
    if (engTarget > 0) {
      targets.ENGINEERING_LAB = engTarget;
    }
  }

  const totalTargetCount = Object.values(targets).reduce((sum, n) => sum + (n ?? 0), 0);
  const idempotencyKey = `qgen:${batchDate}:${dayType}:${timezone}`;

  return {
    batchDate,
    dayOfWeekName,
    dayType,
    timezone,
    idempotencyKey,
    targets,
    totalTargetCount,
  };
}
