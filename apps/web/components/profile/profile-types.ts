export type ProfileTab =
  | "overview"
  | "problems"
  | "contests"
  | "activity"
  | "achievements";

export interface OtherProfileLink {
  label: string;
  url: string;
}

export interface ProfileHeaderData {
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  college?: string | null;
  location?: string | null;
  headlineRole?: string | null;
  joinedAt: string;
  websiteUrl?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  otherLinks?: OtherProfileLink[];
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
}

export interface ProfilePrivacySettings {
  isPublic: boolean;
  showActivity: boolean;
  showContests: boolean;
  showAchievements: boolean;
  showSocialLinks: boolean;
}

export interface ProfileStatsData {
  totalProblemsSolved: number;
  totalSubmissions: number;
  acceptanceRate: number;
  currentStreak: number;
  maxStreak: number;
  contestRating: number | null;
  globalRank: number | null;
  totalActiveDays: number;
}

export interface DifficultyBucketStat {
  bucket: "Easy" | "Medium" | "Hard";
  solved: number;
  totalAvailable: number;
  completionPercent: number;
}

export interface TopicStatItem {
  slug: string;
  name: string;
  solved: number;
  attempted: number;
  successRate: number;
}

export interface HeatmapDay365 {
  dateKey: string;
  submissions: number;
  solved: number;
}

export interface ContestHistoryEntry {
  contestId: string;
  slug: string;
  title: string;
  date: string;
  rank: number | null;
  problemsSolved: number;
}

export interface ProfileAchievement {
  id: string;
  category: "Problem Solving" | "Consistency" | "Competition" | "Learning";
  name: string;
  description: string;
  icon: "check" | "sparkles" | "trophy" | "code" | "network" | "layers";
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface ProfileActivityItem {
  id: string;
  kind: string;
  title: string;
  context: string;
  timestamp: string;
  href?: string;
}

export interface SolvedProblemItem {
  slug: string;
  title: string;
  difficulty: string;
  bucket: "Easy" | "Medium" | "Hard";
  topics: string[];
  solvedAt: string;
  language: string;
}

export interface UserProfilePayload {
  isPrivate: boolean;
  isOwner: boolean;
  header: ProfileHeaderData;
  privacy?: ProfilePrivacySettings;
  stats?: ProfileStatsData;
  difficultyDistribution?: DifficultyBucketStat[];
  topicStats?: TopicStatItem[];
  activityCalendar?: {
    days: HeatmapDay365[];
    totalSubmissions365: number;
    totalSolved365: number;
    activeDays365: number;
    currentStreak: number;
    maxStreak: number;
  } | null;
  contestPerformance?: {
    currentRating: number | null;
    highestRating: number | null;
    globalRank: number | null;
    totalContests: number;
    topTenFinishes: number;
    ratingProgression: Array<{ date: string; rating: number; delta: number }>;
    history: ContestHistoryEntry[];
  } | null;
  languages?: Array<{
    language: string;
    count: number;
    percentage: number;
  }>;
  achievements?: ProfileAchievement[] | null;
  recentActivity?: ProfileActivityItem[] | null;
  solvedProblems?: SolvedProblemItem[];
}
