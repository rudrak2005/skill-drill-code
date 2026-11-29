export const SKILL_PASSPORT_VERSION = "day54-skill-passport-v1";

export interface PassportProjectInput {
  id?: string;
  title: string;
  description: string;
  techStack: string[];
  repoUrl?: string;
}

export interface PassportInterviewPracticeInput {
  id?: string;
  topic: string;
  scorePercent: number;
  date: string;
  notes?: string;
}

export interface PassportLanguageStat {
  language: string;
  submissions: number;
  accepted: number;
  acceptanceRatePercent: number;
}

export interface PassportSnapshotInput {
  dsaSolvedCount: number;
  avgTopicMastery: number;
  languages: PassportLanguageStat[];
  sqlSolvedCount: number;
  dbmsMasteredCount: number;
  contestsParticipated: number;
  projectsCount: number;
  interviewReadinessScore: number;
  assessmentsCompletedCount: number;
  avgAssessmentScorePercent: number;
}

export function computePassportOverallScore(input: PassportSnapshotInput): {
  overallScore: number;
  tierLabel: string;
} {
  const dsaScore = Math.min(100, input.dsaSolvedCount * 5 + input.avgTopicMastery * 0.5);
  const langScore = Math.min(100, input.languages.length * 25);
  const sqlDbmsScore = Math.min(
    100,
    input.sqlSolvedCount * 15 + input.dbmsMasteredCount * 15,
  );
  const contestScore = Math.min(100, input.contestsParticipated * 25);
  const projectScore = Math.min(100, input.projectsCount * 35);
  const interviewScore = Math.min(100, input.interviewReadinessScore);
  const assessmentScore =
    input.assessmentsCompletedCount > 0
      ? Math.min(100, input.avgAssessmentScorePercent)
      : 0;

  const weighted =
    dsaScore * 0.25 +
    langScore * 0.1 +
    sqlDbmsScore * 0.15 +
    contestScore * 0.1 +
    projectScore * 0.15 +
    interviewScore * 0.1 +
    assessmentScore * 0.15;

  const overallScore = Math.round(weighted * 10) / 10;

  let tierLabel = "Emerging Builder";
  if (overallScore >= 85) tierLabel = "Staff / Principal Verified";
  else if (overallScore >= 70) tierLabel = "Senior Engineering Ready";
  else if (overallScore >= 45) tierLabel = "Production Ready";
  else if (overallScore >= 20) tierLabel = "Active Practitioner";

  return { overallScore, tierLabel };
}

// --- Day 55: Passport Visibility, Achievements & Certificates ---

export const PASSPORT_VISIBILITY_VERSION = "day55-passport-visibility-v1";

export interface PassportAchievement {
  id: string;
  title: string;
  description: string;
  category: string;
  earned: boolean;
}

export interface PassportCertificate {
  id: string;
  title: string;
  issuer: string;
  issuedAt: string;
  credentialId: string;
  verifyUrl?: string;
}

export function computePassportAchievements(
  input: PassportSnapshotInput,
): PassportAchievement[] {
  return [
    {
      id: "ach-dsa-1",
      title: "Algorithmic Foundation",
      description: "Solved at least 1 DSA problem with an accepted submission.",
      category: "DSA",
      earned: input.dsaSolvedCount >= 1,
    },
    {
      id: "ach-polyglot",
      title: "Multi-Language Engineer",
      description: "Submitted accepted solutions in 2 or more programming languages.",
      category: "Languages",
      earned: input.languages.filter((l) => l.accepted > 0).length >= 2,
    },
    {
      id: "ach-sql",
      title: "SQL Query Specialist",
      description: "Completed at least 1 SQL Workspace challenge.",
      category: "SQL",
      earned: input.sqlSolvedCount >= 1,
    },
    {
      id: "ach-dbms",
      title: "DBMS Internals Explorer",
      description: "Mastered at least 1 DBMS Learning scenario.",
      category: "DBMS",
      earned: input.dbmsMasteredCount >= 1,
    },
    {
      id: "ach-contest",
      title: "Contest Competitor",
      description: "Participated in at least 1 live coding contest.",
      category: "Contests",
      earned: input.contestsParticipated >= 1,
    },
    {
      id: "ach-assessment",
      title: "Assessment Certified",
      description: "Completed an engineering assessment with >= 60% score.",
      category: "Assessments",
      earned:
        input.assessmentsCompletedCount >= 1 && input.avgAssessmentScorePercent >= 60,
    },
    {
      id: "ach-builder",
      title: "Project Builder",
      description: "Added at least 1 verified engineering project.",
      category: "Projects",
      earned: input.projectsCount >= 1,
    },
  ];
}

export function generateVerificationCode(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `AA-PASS-${rand}`;
}

export function generateShareSlug(displayName: string): string {
  const base = displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "developer"}-${suffix}`;
}

