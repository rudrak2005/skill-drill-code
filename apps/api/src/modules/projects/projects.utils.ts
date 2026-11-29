export const DSA_PROJECT_MAPPING_VERSION = "day61-dsa-project-mapping-v1";

export type ProjectLevel = "FOUNDATION" | "INTERMEDIATE" | "PRODUCTION";

export interface DsaProjectCatalogItem {
  slug: string;
  title: string;
  level: ProjectLevel;
  dsaConcepts: string[];
  summary: string;
  whyThisProject: string;
  milestones: string[];
  estimatedHours: number;
  realWorldUseCase: string;
}

export const DSA_CONCEPT_PROJECT_CATALOG: DsaProjectCatalogItem[] = [
  {
    slug: "lru-cache-engine",
    title: "LRU Cache Engine",
    level: "FOUNDATION",
    dsaConcepts: ["Hash Map", "Doubly Linked List", "O(1) Eviction"],
    summary:
      "Build an in-memory cache with constant-time get/put operations, capacity eviction, and TTL expiry.",
    whyThisProject:
      "Combines O(1) key lookup (Hash Map) with O(1) recency reordering (Doubly Linked List) — the exact core of Redis and CPU page caches.",
    milestones: [
      "Implement Node + Doubly Linked List with head/tail sentinels",
      "Wire Hash Map index for O(1) lookup and promotion",
      "Add TTL expiration and hit/miss telemetry counters",
    ],
    estimatedHours: 4,
    realWorldUseCase: "API response caching & session stores",
  },
  {
    slug: "autocomplete-search-trie",
    title: "Autocomplete Search Trie",
    level: "FOUNDATION",
    dsaConcepts: ["Trie", "Prefix Tree", "Heap"],
    summary:
      "Create a fast prefix-matching search bar that ranks top-K suggestions by query frequency.",
    whyThisProject:
      "Demonstrates how Tries compress shared prefixes and pair with a Min-Heap to return top-K completions in milliseconds.",
    milestones: [
      "Build Trie node structure with frequency weights",
      "Implement DFS prefix collection + Top-K Min-Heap ranking",
      "Benchmark lookup latency on 50k dictionary words",
    ],
    estimatedHours: 5,
    realWorldUseCase: "IDE symbol completion & e-commerce search bars",
  },
  {
    slug: "expression-ast-parser",
    title: "Expression & Rule AST Evaluator",
    level: "FOUNDATION",
    dsaConcepts: ["Stack", "Recursion", "Binary Tree"],
    summary:
      "Parse infix boolean/math expressions into an Abstract Syntax Tree and evaluate rules safely.",
    whyThisProject:
      "Turns classic Stack shunting-yard and tree traversal problems into a real query filter and pricing rule engine.",
    milestones: [
      "Tokenize expressions and convert infix to AST using Stacks",
      "Evaluate AST nodes recursively with short-circuit logic",
      "Add custom variable bindings and syntax error reporting",
    ],
    estimatedHours: 5,
    realWorldUseCase: "Feature flag rule engines & SQL filter evaluators",
  },
  {
    slug: "rate-limiter-gateway",
    title: "Sliding Window Rate Limiter",
    level: "INTERMEDIATE",
    dsaConcepts: ["Sliding Window", "Queue", "Hash Map"],
    summary:
      "Implement a per-tenant API rate limiter supporting fixed window, sliding log, and token bucket modes.",
    whyThisProject:
      "Directly applies Sliding Window queues and timestamp eviction to protect backend APIs from traffic spikes.",
    milestones: [
      "Build sliding window request timestamp queue per tenant key",
      "Implement token bucket refill math without background timers",
      "Simulate burst traffic and verify 429 Retry-After headers",
    ],
    estimatedHours: 6,
    realWorldUseCase: "API gateways & DDoS protection middleware",
  },
  {
    slug: "task-dependency-scheduler",
    title: "DAG Task Dependency Scheduler",
    level: "INTERMEDIATE",
    dsaConcepts: ["Graph", "Topological Sort", "BFS"],
    summary:
      "Schedule build/workflow jobs respecting dependencies, detecting cycles, and maximizing parallel stages.",
    whyThisProject:
      "Uses Kahn's algorithm (Topological Sort + BFS levels) to compute execution waves just like Airflow, Bazel, or GitHub Actions.",
    milestones: [
      "Model jobs as a Directed Acyclic Graph with in-degree map",
      "Detect circular dependencies and report exact cycle path",
      "Group independent tasks into parallel execution waves",
    ],
    estimatedHours: 7,
    realWorldUseCase: "CI/CD pipelines & data workflow orchestrators",
  },
  {
    slug: "route-pathfinder-engine",
    title: "Route Pathfinder & Dispatch Engine",
    level: "INTERMEDIATE",
    dsaConcepts: ["Graph", "Dijkstra", "Priority Queue"],
    summary:
      "Compute fastest delivery routes on weighted road graphs with dynamic traffic multipliers.",
    whyThisProject:
      "Applies Priority Queue + Dijkstra shortest-path algorithms to real-time logistics and navigation.",
    milestones: [
      "Construct adjacency-list weighted graph with road segments",
      "Implement Dijkstra with Min-Heap priority queue",
      "Support live edge weight updates for traffic congestion",
    ],
    estimatedHours: 8,
    realWorldUseCase: "Ride-sharing dispatch & delivery routing",
  },
  {
    slug: "log-structured-search-index",
    title: "Mini Log-Structured Search Index",
    level: "PRODUCTION",
    dsaConcepts: ["Inverted Index", "Binary Search", "Merge Sort"],
    summary:
      "Build a full-text search index with immutable sorted segments, k-way merge compaction, and boolean queries.",
    whyThisProject:
      "Shows how Inverted Indexes, Binary Search over sorted postings, and Merge Sort compaction power Lucene and Elasticsearch.",
    milestones: [
      "Tokenize documents into an in-memory Inverted Index",
      "Flush sorted segments and intersect postings lists with Binary Search",
      "Implement k-way Merge Sort segment compaction",
    ],
    estimatedHours: 10,
    realWorldUseCase: "Full-text search engines & log analytics",
  },
  {
    slug: "consistent-hash-ring",
    title: "Distributed Consistent Hash Ring",
    level: "PRODUCTION",
    dsaConcepts: ["Binary Search", "Hash Map", "Balanced Tree"],
    summary:
      "Route cache/storage keys across dynamic cluster nodes with virtual nodes and minimal key movement.",
    whyThisProject:
      "Pairs Sorted Ring + Binary Search with virtual nodes to achieve balanced sharding — the backbone of DynamoDB and Cassandra.",
    milestones: [
      "Implement sorted hash ring with virtual node replicas",
      "Use Binary Search (upper_bound) for O(log N) node routing",
      "Measure key redistribution percentage when nodes join or leave",
    ],
    estimatedHours: 9,
    realWorldUseCase: "Distributed cache sharding & storage partitioning",
  },
];

export interface ProjectRecommendationResult {
  project: DsaProjectCatalogItem;
  matchScore: number;
  matchedConcepts: string[];
  aiExplanation: string;
}

export function mapConceptsToProjects(input: {
  concepts?: string[];
  level?: string;
}): Array<DsaProjectCatalogItem & { matchScore: number; matchedConcepts: string[] }> {
  const normalizedConcepts = (input.concepts ?? [])
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  const targetLevel = input.level?.trim().toUpperCase();

  const scored = DSA_CONCEPT_PROJECT_CATALOG.map((item) => {
    const matchedConcepts = item.dsaConcepts.filter((dc) =>
      normalizedConcepts.some(
        (nc) => dc.toLowerCase().includes(nc) || nc.includes(dc.toLowerCase()),
      ),
    );
    let score = matchedConcepts.length * 30;
    if (targetLevel && targetLevel !== "ALL" && item.level === targetLevel) {
      score += 25;
    }
    if (normalizedConcepts.length === 0) {
      score += item.level === "FOUNDATION" ? 20 : item.level === "INTERMEDIATE" ? 15 : 10;
    }
    return {
      ...item,
      matchScore: Math.min(100, Math.max(20, score)),
      matchedConcepts,
    };
  });

  return scored.sort((a, b) => b.matchScore - a.matchScore);
}

export function buildDeterministicProjectExplanation(input: {
  project: DsaProjectCatalogItem;
  concepts?: string[];
  goal?: string;
}): string {
  const focus =
    input.concepts && input.concepts.length > 0
      ? input.concepts.join(", ")
      : input.project.dsaConcepts.join(", ");
  const goalClause = input.goal?.trim()
    ? ` Aligned with your goal ("${input.goal.trim()}"),`
    : "";

  return `${input.project.title} (${input.project.level}) is a high-leverage bridge from ${focus} to production engineering.${goalClause} ${input.project.whyThisProject} Start with Milestone 1 (${input.project.milestones[0]}) to validate the core data structure invariants before adding real-world telemetry.`;
}
