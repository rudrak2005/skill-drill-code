export interface SeedCompanyQuestion {
  companySlug: string;
  jobRole: string;
  experienceLevel: "INTERN" | "ENTRY" | "MID" | "SENIOR" | "STAFF";
  interviewType: "FULL_TIME" | "INTERNSHIP";
  campusType: "ON_CAMPUS" | "OFF_CAMPUS";
  interviewYear: number;
  roundNumber: number;
  roundType: string;
  category:
    | "DSA_ALGORITHMS"
    | "CODING_PROBLEMS"
    | "DEBUGGING"
    | "CODE_REVIEW"
    | "CODE_OPTIMIZATION"
    | "OOP"
    | "OPERATING_SYSTEMS"
    | "DBMS"
    | "COMPUTER_NETWORKS"
    | "SYSTEM_DESIGN"
    | "LOW_LEVEL_DESIGN"
    | "HIGH_LEVEL_DESIGN"
    | "MACHINE_LEARNING"
    | "AI_ENGINEERING"
    | "CYBERSECURITY"
    | "REAL_WORLD_ENGINEERING"
    | "PROJECT_BASED_INTERVIEW"
    | "BEHAVIORAL_HR";
  difficulty: "ROOKIE" | "CORE" | "ELITE" | "APEX";
  title: string;
  questionStatement: string;
  constraintsText: string;
  examples: Array<{ input: string; output: string }>;
  expectedSkills: string[];
  sourceType: "ADMIN_CREATED" | "PUBLIC_CANDIDATE_REPORT";
  attribution: string;
  verificationStatus: "ADMIN_REVIEWED" | "CANDIDATE_REPORTED";
  linkedEngineeringSlug?: string;
}

export const INITIAL_COMPANY_QUESTIONS: SeedCompanyQuestion[] = [
  {
    companySlug: "google",
    jobRole: "Software Engineer",
    experienceLevel: "ENTRY",
    interviewType: "FULL_TIME",
    campusType: "OFF_CAMPUS",
    interviewYear: 2025,
    roundNumber: 2,
    roundType: "Technical Coding & Rate Limiting",
    category: "DSA_ALGORITHMS",
    difficulty: "ELITE",
    title: "Sliding Window Log Rate Limiter per Tenant",
    questionStatement:
      "Design and implement an exact sliding-window rate limiter that allows at most K requests per W milliseconds for each tenant key, pruning expired timestamps.",
    constraintsText: "1 <= K <= 10^4, 1 <= W <= 10^6, timestamps non-decreasing.",
    examples: [{ input: "limit=2, windowMs=1000, allow('u1',100), allow('u1',200), allow('u1',300)", output: "true, true, false" }],
    expectedSkills: ["Sliding Window", "Deque / Log Pruning", "Time Complexity"],
    sourceType: "ADMIN_CREATED",
    attribution: "AlgoArenaAI Curated Practice Bank (linked to Engineering Lab)",
    verificationStatus: "ADMIN_REVIEWED",
    linkedEngineeringSlug: "api-gateway-sliding-window-rate-limiter",
  },
  {
    companySlug: "amazon",
    jobRole: "SDE-1",
    experienceLevel: "ENTRY",
    interviewType: "FULL_TIME",
    campusType: "ON_CAMPUS",
    interviewYear: 2025,
    roundNumber: 2,
    roundType: "Low-Level Design & Refactoring",
    category: "LOW_LEVEL_DESIGN",
    difficulty: "CORE",
    title: "Inventory Stock Reservation & Atomic Release",
    questionStatement:
      "Design an inventory service that reserves stock for checkout orders and releases unconfirmed reservations without ever allowing negative available inventory.",
    constraintsText: "Quantities must be positive integers; release cannot exceed reserved count.",
    examples: [{ input: "reserve('SKU1', 3) on stock=5 -> release('SKU1', 2)", output: "available=4, reserved=1" }],
    expectedSkills: ["OOP", "Invariants", "Refactoring"],
    sourceType: "ADMIN_CREATED",
    attribution: "AlgoArenaAI Curated Practice Bank (linked to Engineering Lab)",
    verificationStatus: "ADMIN_REVIEWED",
    linkedEngineeringSlug: "inventory-stock-reservation-refactor",
  },
  {
    companySlug: "paypal",
    jobRole: "Backend Engineer",
    experienceLevel: "MID",
    interviewType: "FULL_TIME",
    campusType: "OFF_CAMPUS",
    interviewYear: 2025,
    roundNumber: 3,
    roundType: "Concurrency & Ledger Integrity",
    category: "DEBUGGING",
    difficulty: "APEX",
    title: "Fix Concurrent Double-Spend Race in Account Transfer",
    questionStatement:
      "Two concurrent transfers from the same account pass the balance check before either commits, causing an overdraft. Diagnose and fix the race condition while preserving total balance invariants.",
    constraintsText: "Must handle concurrent Promise.all transfers safely.",
    examples: [{ input: "balance=100, concurrent transfers of 80 and 80", output: "Only 1 succeeds, balance=20" }],
    expectedSkills: ["Concurrency", "Locking", "Idempotency"],
    sourceType: "ADMIN_CREATED",
    attribution: "AlgoArenaAI Curated Practice Bank (linked to Engineering Lab)",
    verificationStatus: "ADMIN_REVIEWED",
    linkedEngineeringSlug: "banking-concurrent-transfer-race",
  },
  {
    companySlug: "meta",
    jobRole: "Production Engineer / SWE",
    experienceLevel: "MID",
    interviewType: "FULL_TIME",
    campusType: "OFF_CAMPUS",
    interviewYear: 2025,
    roundNumber: 2,
    roundType: "Performance & Scaling",
    category: "CODE_OPTIMIZATION",
    difficulty: "ELITE",
    title: "Eliminate N+1 Queries in News Feed Hydration",
    questionStatement:
      "Optimize a slow feed hydration function that executes O(N) separate user and like-count queries per post into O(1) batched lookups.",
    constraintsText: "Store calls must stay <= 3 regardless of feed size N.",
    examples: [{ input: "100 posts", output: "2 batched store calls, 0 per-post calls" }],
    expectedSkills: ["Batching", "N+1 Elimination", "Backend Performance"],
    sourceType: "PUBLIC_CANDIDATE_REPORT",
    attribution: "Candidate-reported pattern (verified practice equivalent)",
    verificationStatus: "CANDIDATE_REPORTED",
    linkedEngineeringSlug: "social-feed-n-plus-one-performance",
  },
  {
    companySlug: "microsoft",
    jobRole: "Software Engineer",
    experienceLevel: "ENTRY",
    interviewType: "FULL_TIME",
    campusType: "ON_CAMPUS",
    interviewYear: 2025,
    roundNumber: 1,
    roundType: "Security & Auth Review",
    category: "CYBERSECURITY",
    difficulty: "ELITE",
    title: "Audit & Fix Session Token Verification Bypass",
    questionStatement:
      "Review an authentication verifier that ignores revocation timestamps, permits clock-skew expired tokens, and uses non-constant-time comparison.",
    constraintsText: "Use timingSafeEqual and reject non-ACTIVE user accounts.",
    examples: [{ input: "revokedAt != null", output: "false" }],
    expectedSkills: ["Authentication", "Timing-Safe Crypto", "Code Review"],
    sourceType: "ADMIN_CREATED",
    attribution: "AlgoArenaAI Curated Practice Bank (linked to Engineering Lab)",
    verificationStatus: "ADMIN_REVIEWED",
    linkedEngineeringSlug: "auth-session-validation-bypass",
  },
  {
    companySlug: "flipkart",
    jobRole: "SDE-1",
    experienceLevel: "ENTRY",
    interviewType: "FULL_TIME",
    campusType: "ON_CAMPUS",
    interviewYear: 2025,
    roundNumber: 2,
    roundType: "Machine Coding / Debugging",
    category: "REAL_WORLD_ENGINEERING",
    difficulty: "CORE",
    title: "E-commerce Cart Discount & Tax Precision Bug",
    questionStatement:
      "Fix floating-point arithmetic drift and discount ordering in an e-commerce checkout calculator where vouchers could drive totals negative.",
    constraintsText: "Use integer cents internally; clamp discounted subtotal at 0.",
    examples: [{ input: "item=19.99 x 2, tax=10%", output: "43.98" }],
    expectedSkills: ["Debugging", "Precision Arithmetic", "Edge Cases"],
    sourceType: "ADMIN_CREATED",
    attribution: "AlgoArenaAI Curated Practice Bank (linked to Engineering Lab)",
    verificationStatus: "ADMIN_REVIEWED",
    linkedEngineeringSlug: "ecommerce-cart-pricing-bug",
  },
  {
    companySlug: "uber",
    jobRole: "Software Engineer",
    experienceLevel: "MID",
    interviewType: "FULL_TIME",
    campusType: "OFF_CAMPUS",
    interviewYear: 2025,
    roundNumber: 3,
    roundType: "Distributed Messaging",
    category: "SYSTEM_DESIGN",
    difficulty: "CORE",
    title: "Idempotent Chat & Dispatch Message Delivery",
    questionStatement:
      "Prevent duplicate message persistence when mobile clients retry requests over unreliable networks using room-scoped idempotency keys.",
    constraintsText: "Same clientMessageId in different rooms must remain isolated.",
    examples: [{ input: "sendMessage(r1, k1) twice", output: "1 persisted message returned" }],
    expectedSkills: ["Idempotency", "Distributed Systems", "Messaging"],
    sourceType: "PUBLIC_CANDIDATE_REPORT",
    attribution: "Candidate-reported pattern (practice simulation)",
    verificationStatus: "CANDIDATE_REPORTED",
    linkedEngineeringSlug: "chat-duplicate-message-delivery",
  },
  {
    companySlug: "atlassian",
    jobRole: "Backend Engineer",
    experienceLevel: "MID",
    interviewType: "FULL_TIME",
    campusType: "OFF_CAMPUS",
    interviewYear: 2025,
    roundNumber: 2,
    roundType: "Security & Access Control",
    category: "CODE_REVIEW",
    difficulty: "CORE",
    title: "Fix IDOR Authorization Vulnerability in Document ACL",
    questionStatement:
      "Any authenticated user can read PRIVATE documents by UUID. Implement strict owner, collaborator, and admin RBAC checks.",
    constraintsText: "Return false for missing user/document or unauthorized PRIVATE reads.",
    examples: [{ input: "non-owner on PRIVATE doc", output: "false" }],
    expectedSkills: ["OWASP IDOR", "RBAC", "Access Control"],
    sourceType: "ADMIN_CREATED",
    attribution: "AlgoArenaAI Curated Practice Bank (linked to Engineering Lab)",
    verificationStatus: "ADMIN_REVIEWED",
    linkedEngineeringSlug: "access-control-idor-authorization-fix",
  },
];
