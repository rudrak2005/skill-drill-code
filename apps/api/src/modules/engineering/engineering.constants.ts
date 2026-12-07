export const ENGINEERING_CATEGORIES = [
  "DEBUGGING",
  "CODE_UNDERSTANDING",
  "REFACTORING",
  "PERFORMANCE",
  "TESTING",
  "SECURITY",
  "ARCHITECTURE",
] as const;

export type EngineeringCategory = (typeof ENGINEERING_CATEGORIES)[number];

export const ENGINEERING_DIFFICULTIES = [
  "ROOKIE",
  "CORE",
  "ELITE",
  "APEX",
  "QUANTUM",
  "MINDBEND",
] as const;

export const ENGINEERING_STATUSES = [
  "DRAFT",
  "REVIEW",
  "APPROVED",
  "PUBLISHED",
  "ARCHIVED",
] as const;

export const ENGINEERING_SOURCE_TYPES = [
  "GITHUB",
  "SWE_BENCH",
  "BUGSINPY",
  "CUSTOM",
] as const;

export const ENGINEERING_AI_POLICIES = [
  "DISABLED",
  "ASSISTED",
  "AGENT_ALLOWED",
] as const;

export const ENGINEERING_AI_MODES = [
  "EXPLAIN",
  "DEBUG",
  "HINT",
  "REVIEW",
  "OPTIMIZE",
  "AGENT",
] as const;

export type EngineeringAiMode = (typeof ENGINEERING_AI_MODES)[number];

export const ENGINEERING_INTERVIEW_FORMATS = [
  "BUG_FIX",
  "FEATURE_DEV",
  "CODE_REVIEW",
  "PRODUCTION_INCIDENT",
  "ARCHITECTURE",
  "LEGACY_CODE",
  "AI_PAIR",
] as const;

export const DEFAULT_ENGINEERING_RUBRIC = {
  correctnessHiddenTests: 30,
  debuggingRootCause: 20,
  codeQualityArchitecture: 15,
  performanceOptimization: 15,
  testingEdgeCases: 10,
  technicalExplanation: 10,
} as const;

export const SYSTEM_DESIGN_LAB_TOPICS = [
  {
    slug: "url-shortener",
    title: "URL Shortener",
    summary: "High-throughput base62 short link generator with read-heavy caching and collision-free ID allocation.",
  },
  {
    slug: "chat-application",
    title: "Chat Application",
    summary: "Real-time bidirectional messaging with delivery receipts, ordering, and offline sync.",
  },
  {
    slug: "social-media-feed",
    title: "Social Media Feed",
    summary: "Hybrid fan-out-on-write / fan-out-on-read timeline ranking and pagination.",
  },
  {
    slug: "ecommerce-platform",
    title: "E-commerce Platform",
    summary: "Inventory reservation, idempotent checkout, and order state machine.",
  },
  {
    slug: "notification-system",
    title: "Notification System",
    summary: "Multi-channel prioritized delivery (Email, Push, SMS) with dead-letter retries.",
  },
  {
    slug: "file-storage",
    title: "File Storage Service",
    summary: "Chunked uploads, deduplication, presigned URLs, and metadata indexing.",
  },
  {
    slug: "video-streaming",
    title: "Video Streaming",
    summary: "Adaptive bitrate transcoding pipeline, manifest serving, and edge CDN caching.",
  },
  {
    slug: "distributed-cache",
    title: "Distributed Cache",
    summary: "Consistent hashing, eviction policies, replication, and hot-key mitigation.",
  },
  {
    slug: "rate-limiter",
    title: "Rate Limiter",
    summary: "Distributed token bucket / sliding window counter in Redis with low-latency fallback.",
  },
  {
    slug: "job-queue",
    title: "Job Queue",
    summary: "At-least-once task scheduling, visibility timeouts, worker heartbeats, and DLQs.",
  },
] as const;

export const SANDBOX_DEFAULTS = {
  timeoutSeconds: 15,
  memoryLimitMb: 512,
  cpuLimit: "1.0",
  pidsLimit: 64,
  maxStdoutBytes: 65_536,
  maxArchiveBytes: 10 * 1024 * 1024,
  maxFileCount: 250,
} as const;

export const APPROVED_GITHUB_HOSTS = new Set(["github.com", "api.github.com"]);
export const APPROVED_OPEN_SOURCE_LICENSES = new Set([
  "MIT",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "MPL-2.0",
  "Unlicense",
  "CC0-1.0",
]);
