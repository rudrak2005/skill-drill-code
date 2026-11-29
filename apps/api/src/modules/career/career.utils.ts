export const CAREER_VERSION = "day76-77-career-v1";

export interface SeedJobSpec {
  slug: string;
  title: string;
  company: string;
  roleType: "FULL_TIME" | "INTERNSHIP";
  location: string;
  workMode: "REMOTE" | "HYBRID" | "ONSITE";
  skills: string[];
  salaryRange: string;
  applyUrl: string;
  daysUntilExpiry: number;
}

export const SEED_JOB_POSTINGS: SeedJobSpec[] = [
  {
    slug: "stripe-backend-systems-engineer",
    title: "Backend Distributed Systems Engineer",
    company: "Stripe",
    roleType: "FULL_TIME",
    location: "Bengaluru / Remote",
    workMode: "REMOTE",
    skills: ["TypeScript", "Distributed Systems", "PostgreSQL", "Redis", "System Design"],
    salaryRange: "$145k - $185k",
    applyUrl: "https://stripe.com/jobs",
    daysUntilExpiry: 25,
  },
  {
    slug: "vercel-fullstack-swe-intern",
    title: "Software Engineer Intern (Developer Platform)",
    company: "Vercel",
    roleType: "INTERNSHIP",
    location: "San Francisco, CA",
    workMode: "REMOTE",
    skills: ["TypeScript", "React", "Next.js", "DSA"],
    salaryRange: "$55/hr",
    applyUrl: "https://vercel.com/careers",
    daysUntilExpiry: 18,
  },
  {
    slug: "datadog-storage-engine-sde",
    title: "Database & Storage Engine Engineer",
    company: "Datadog",
    roleType: "FULL_TIME",
    location: "New York, NY",
    workMode: "HYBRID",
    skills: ["DBMS", "SQL", "Indexing", "Go", "System Design"],
    salaryRange: "$160k - $210k",
    applyUrl: "https://careers.datadoghq.com",
    daysUntilExpiry: 30,
  },
  {
    slug: "razorpay-sde-intern",
    title: "Backend Engineering Intern",
    company: "Razorpay",
    roleType: "INTERNSHIP",
    location: "Bengaluru, India",
    workMode: "ONSITE",
    skills: ["DSA", "SQL", "Node.js", "Caching"],
    salaryRange: "INR 75k/mo",
    applyUrl: "https://razorpay.com/jobs",
    daysUntilExpiry: 14,
  },
  {
    slug: "cloudflare-edge-runtime-engineer",
    title: "Edge Runtime & Sandboxing Engineer",
    company: "Cloudflare",
    roleType: "FULL_TIME",
    location: "London, UK",
    workMode: "HYBRID",
    skills: ["System Design", "Concurrency", "Networking", "Rust"],
    salaryRange: "$150k - $195k",
    applyUrl: "https://www.cloudflare.com/careers",
    daysUntilExpiry: 22,
  },
  {
    slug: "linear-product-engineer",
    title: "Product Infrastructure Engineer",
    company: "Linear",
    roleType: "FULL_TIME",
    location: "Remote",
    workMode: "REMOTE",
    skills: ["TypeScript", "GraphQL", "PostgreSQL", "Sync Engines"],
    salaryRange: "$155k - $190k",
    applyUrl: "https://linear.app/careers",
    daysUntilExpiry: -2,
  },
];

export function isJobExpired(expiresAt: Date | string, now = Date.now()): boolean {
  const ts = typeof expiresAt === "string" ? Date.parse(expiresAt) : expiresAt.getTime();
  return Number.isNaN(ts) ? false : ts < now;
}

export function filterJobPostings<
  T extends {
    title: string;
    company: string;
    roleType: string;
    location: string;
    workMode: string;
    skillsJson: unknown;
  },
>(
  jobs: T[],
  filters: {
    q?: string;
    roleType?: string;
    location?: string;
    workMode?: string;
    skill?: string;
  },
): T[] {
  const q = filters.q?.trim().toLowerCase();
  const roleType = filters.roleType?.trim().toUpperCase();
  const location = filters.location?.trim().toLowerCase();
  const workMode = filters.workMode?.trim().toUpperCase();
  const skill = filters.skill?.trim().toLowerCase();

  return jobs.filter((job) => {
    const skills = Array.isArray(job.skillsJson)
      ? (job.skillsJson as string[])
      : [];
    if (
      q &&
      !job.title.toLowerCase().includes(q) &&
      !job.company.toLowerCase().includes(q) &&
      !skills.some((s) => s.toLowerCase().includes(q))
    ) {
      return false;
    }
    if (roleType && roleType !== "ALL" && job.roleType !== roleType) {
      return false;
    }
    if (workMode && workMode !== "ALL" && job.workMode !== workMode) {
      return false;
    }
    if (location && !job.location.toLowerCase().includes(location)) {
      return false;
    }
    if (skill && !skills.some((s) => s.toLowerCase().includes(skill))) {
      return false;
    }
    return true;
  });
}

export interface SkillMatchRecommendation {
  skill: string;
  action: string;
  route: string;
}

export function computeJobSkillMatch(input: {
  requiredSkills: string[];
  currentSkills: string[];
  passportOverallScore: number | null;
}): {
  matchPercent: number;
  matchedSkills: string[];
  missingSkills: string[];
  recommendations: SkillMatchRecommendation[];
} {
  const currentLower = new Set(input.currentSkills.map((s) => s.toLowerCase()));
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const req of input.requiredSkills) {
    const low = req.toLowerCase();
    const isMatched =
      currentLower.has(low) ||
      Array.from(currentLower).some((c) => c.includes(low) || low.includes(c));
    if (isMatched) matchedSkills.push(req);
    else missingSkills.push(req);
  }

  const baseRatio =
    input.requiredSkills.length > 0
      ? (matchedSkills.length / input.requiredSkills.length) * 80
      : 50;
  const passportBoost = input.passportOverallScore
    ? Math.min(20, Math.round((input.passportOverallScore / 100) * 20))
    : 0;
  const matchPercent = Math.min(100, Math.round(baseRatio + passportBoost));

  const recommendations: SkillMatchRecommendation[] = missingSkills.map((skill) => {
    const low = skill.toLowerCase();
    if (low.includes("sql") || low.includes("postgres") || low.includes("dbms") || low.includes("index")) {
      return { skill, action: `Practice ${skill} in SQL Workspace & DBMS Lab`, route: "/sql-workspace" };
    }
    if (low.includes("system") || low.includes("redis") || low.includes("cache") || low.includes("distributed")) {
      return { skill, action: `Design a ${skill} architecture on System Design Canvas`, route: "/system-design" };
    }
    if (low.includes("dsa")) {
      return { skill, action: `Build an applied ${skill} project & verify in Builder`, route: "/projects" };
    }
    return { skill, action: `Practice ${skill} trade-offs in AI Interviewer`, route: "/interview" };
  });

  return {
    matchPercent,
    matchedSkills,
    missingSkills,
    recommendations,
  };
}
