export const INITIAL_COMPANIES = [
  { slug: "google", name: "Google", industry: "Search, Cloud & AI", headquarters: "Mountain View, CA", description: "Algorithms, distributed systems, and large-scale engineering interviews." },
  { slug: "microsoft", name: "Microsoft", industry: "Cloud & Productivity", headquarters: "Redmond, WA", description: "Problem solving, OOP/LLD, debugging, and scalable backend architecture." },
  { slug: "amazon", name: "Amazon", industry: "E-commerce & Cloud", headquarters: "Seattle, WA", description: "DSA, Leadership Principles behavioral rounds, and high-availability design." },
  { slug: "meta", name: "Meta", industry: "Social & AI", headquarters: "Menlo Park, CA", description: "Fast-paced coding rounds, product architecture, and debugging." },
  { slug: "apple", name: "Apple", industry: "Hardware & Software", headquarters: "Cupertino, CA", description: "Systems programming, concurrency, OS/memory optimization, and architecture." },
  { slug: "adobe", name: "Adobe", industry: "Creative & Document Cloud", headquarters: "San Jose, CA", description: "DSA, C++/JS internals, OS, DBMS, and engineering craft." },
  { slug: "flipkart", name: "Flipkart", industry: "E-commerce", headquarters: "Bengaluru, India", description: "Machine coding (LLD), problem solving, and high-concurrency commerce systems." },
  { slug: "walmart", name: "Walmart", industry: "Retail Tech", headquarters: "Bentonville, AR", description: "Full-stack coding, SQL/DBMS, and supply-chain scale architecture." },
  { slug: "atlassian", name: "Atlassian", industry: "Collaboration Software", headquarters: "Sydney, Australia", description: "Code design, data structures, refactoring, and team collaboration." },
  { slug: "oracle", name: "Oracle", industry: "Enterprise & Cloud", headquarters: "Austin, TX", description: "DBMS internals, distributed transactions, Java/C++, and cloud infrastructure." },
  { slug: "uber", name: "Uber", industry: "Mobility & Logistics", headquarters: "San Francisco, CA", description: "Graph/geo algorithms, real-time dispatch architecture, and concurrency." },
  { slug: "nvidia", name: "NVIDIA", industry: "AI & Accelerated Computing", headquarters: "Santa Clara, CA", description: "Low-level systems, memory optimization, C++/Python, and parallel computing." },
  { slug: "qualcomm", name: "Qualcomm", industry: "Semiconductors", headquarters: "San Diego, CA", description: "Operating systems, C/C++, bitwise/memory debugging, and embedded systems." },
  { slug: "paypal", name: "PayPal", industry: "FinTech & Payments", headquarters: "San Jose, CA", description: "Transactional integrity, security, idempotency, and API design." },
  { slug: "salesforce", name: "Salesforce", industry: "Enterprise CRM & Cloud", headquarters: "San Francisco, CA", description: "Multi-tenant architecture, DSA, Apex/Java, and scalability." },
] as const;

export const COMPANY_QUESTION_CATEGORIES = [
  "DSA_ALGORITHMS",
  "CODING_PROBLEMS",
  "DEBUGGING",
  "CODE_REVIEW",
  "CODE_OPTIMIZATION",
  "OOP",
  "OPERATING_SYSTEMS",
  "DBMS",
  "COMPUTER_NETWORKS",
  "SYSTEM_DESIGN",
  "LOW_LEVEL_DESIGN",
  "HIGH_LEVEL_DESIGN",
  "MACHINE_LEARNING",
  "AI_ENGINEERING",
  "CYBERSECURITY",
  "REAL_WORLD_ENGINEERING",
  "PROJECT_BASED_INTERVIEW",
  "BEHAVIORAL_HR",
] as const;

export const COMPANY_VERIFICATION_STATUSES = [
  "UNVERIFIED",
  "CANDIDATE_REPORTED",
  "SOURCE_VERIFIED",
  "ADMIN_REVIEWED",
  "OUTDATED",
  "DISPUTED",
] as const;

export const COMPANY_SOURCE_TYPES = [
  "ADMIN_CREATED",
  "LEETCODE_AUTHORIZED",
  "GEEKSFORGEEKS_EXPERIENCE",
  "PUBLIC_CANDIDATE_REPORT",
  "GITHUB_PREP_REPO",
  "EXTERNAL_DATASET",
] as const;

export const SIMULATION_TEMPLATES = [
  {
    id: "coding-sprint",
    label: "Practice Simulation: Coding & Problem Solving",
    disclaimer:
      "Practice simulation inspired by industry interview patterns — not an official company hiring assessment.",
    rounds: [
      { roundNumber: 1, roundType: "Online Coding Screen", category: "CODING_PROBLEMS", durationMinutes: 45 },
      { roundNumber: 2, roundType: "DSA & Complexity Deep-Dive", category: "DSA_ALGORITHMS", durationMinutes: 45 },
      { roundNumber: 3, roundType: "Debugging & Code Quality", category: "DEBUGGING", durationMinutes: 35 },
    ],
  },
  {
    id: "full-loop",
    label: "Practice Simulation: Full Engineering Loop",
    disclaimer:
      "Practice simulation inspired by industry interview patterns — not an official company hiring assessment.",
    rounds: [
      { roundNumber: 1, roundType: "DSA & Problem Solving", category: "DSA_ALGORITHMS", durationMinutes: 45 },
      { roundNumber: 2, roundType: "Real-World Engineering / LLD", category: "LOW_LEVEL_DESIGN", durationMinutes: 45 },
      { roundNumber: 3, roundType: "System Design", category: "SYSTEM_DESIGN", durationMinutes: 45 },
      { roundNumber: 4, roundType: "Behavioral & Engineering Decisions", category: "BEHAVIORAL_HR", durationMinutes: 30 },
    ],
  },
] as const;
