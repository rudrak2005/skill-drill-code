import { DSA_CONCEPT_PROJECT_CATALOG } from "./projects.utils.js";

export const PROJECT_ARCHITECTURE_VERSION = "day62-project-architecture-v1";

export interface ArchitectureLayer {
  id: string;
  name: string;
  responsibility: string;
  components: string[];
}

export interface DataFlowStep {
  step: number;
  from: string;
  to: string;
  payload: string;
  complexity: string;
}

export interface FlowchartNode {
  id: string;
  label: string;
  kind: "start" | "process" | "decision" | "end";
  next: Array<{ label?: string; targetId: string }>;
}

export interface DsaOperationMappingItem {
  operation: string;
  dataStructure: string;
  timeComplexity: string;
  spaceComplexity: string;
  invariant: string;
}

export interface ProjectArchitectureSpec {
  version: string;
  slug: string;
  title: string;
  level: string;
  overview: string;
  layers: ArchitectureLayer[];
  dataFlow: DataFlowStep[];
  algorithmFlowchart: FlowchartNode[];
  dsaOperationMapping: DsaOperationMappingItem[];
}

const ARCHITECTURE_SPECS: Record<string, Omit<ProjectArchitectureSpec, "version" | "slug" | "title" | "level">> = {
  "lru-cache-engine": {
    overview:
      "Separates O(1) key indexing from O(1) recency ordering using an in-memory Hash Map pointing directly into Doubly Linked List nodes.",
    layers: [
      {
        id: "api",
        name: "Cache Interface Layer",
        responsibility: "Validates keys, enforces capacity bounds, and emits hit/miss metrics.",
        components: ["get(key)", "put(key, val)", "Telemetry Counter"],
      },
      {
        id: "index",
        name: "Hash Index Layer",
        responsibility: "Provides O(1) direct pointer lookup to doubly-linked list nodes.",
        components: ["Map<string, Node>"],
      },
      {
        id: "eviction",
        name: "Recency Order Layer",
        responsibility: "Tracks MRU at head and LRU at tail with sentinel nodes.",
        components: ["Head Sentinel", "Tail Sentinel", "Doubly Linked Nodes"],
      },
    ],
    dataFlow: [
      { step: 1, from: "Caller", to: "Hash Index", payload: "get(key)", complexity: "O(1)" },
      { step: 2, from: "Hash Index", to: "Recency List", payload: "moveToHead(node)", complexity: "O(1)" },
      { step: 3, from: "Recency List", to: "Hash Index", payload: "evictTail() on overflow", complexity: "O(1)" },
    ],
    algorithmFlowchart: [
      { id: "f1", label: "Receive get/put(key)", kind: "start", next: [{ targetId: "f2" }] },
      {
        id: "f2",
        label: "Key in Hash Map?",
        kind: "decision",
        next: [
          { label: "Yes", targetId: "f3" },
          { label: "No", targetId: "f4" },
        ],
      },
      { id: "f3", label: "Detach & insert at Head (MRU)", kind: "process", next: [{ targetId: "f6" }] },
      { id: "f4", label: "At capacity?", kind: "decision", next: [{ label: "Yes", targetId: "f5" }, { label: "No", targetId: "f3" }] },
      { id: "f5", label: "Pop Tail (LRU) & delete from Map", kind: "process", next: [{ targetId: "f3" }] },
      { id: "f6", label: "Return value / OK", kind: "end", next: [] },
    ],
    dsaOperationMapping: [
      {
        operation: "Lookup key",
        dataStructure: "Hash Map",
        timeComplexity: "O(1)",
        spaceComplexity: "O(N)",
        invariant: "Every non-sentinel list node has exactly one map entry.",
      },
      {
        operation: "Promote to MRU",
        dataStructure: "Doubly Linked List",
        timeComplexity: "O(1)",
        spaceComplexity: "O(1)",
        invariant: "head.next is always the most recently used entry.",
      },
      {
        operation: "Evict LRU",
        dataStructure: "Doubly Linked List + Hash Map",
        timeComplexity: "O(1)",
        spaceComplexity: "O(1)",
        invariant: "tail.prev is evicted before inserting a new key when size === capacity.",
      },
    ],
  },
  "rate-limiter-gateway": {
    overview:
      "Protects downstream APIs per tenant using a Sliding Window timestamp queue paired with O(1) amortized eviction.",
    layers: [
      {
        id: "ingress",
        name: "Gateway Middleware",
        responsibility: "Extracts tenant key and evaluates allow/deny decision.",
        components: ["Tenant Resolver", "429 Header Builder"],
      },
      {
        id: "window",
        name: "Sliding Window Store",
        responsibility: "Maintains sorted request timestamps per tenant key.",
        components: ["Hash Map<tenantId, Queue<ts>>"],
      },
      {
        id: "metrics",
        name: "Quota Telemetry",
        responsibility: "Tracks remaining quota and retry-after intervals.",
        components: ["Remaining Counter", "Reset Timestamp"],
      },
    ],
    dataFlow: [
      { step: 1, from: "Client Request", to: "Gateway", payload: "tenantId + timestamp", complexity: "O(1)" },
      { step: 2, from: "Gateway", to: "Tenant Queue", payload: "Evict ts < now - windowMs", complexity: "O(1) amortized" },
      { step: 3, from: "Tenant Queue", to: "Gateway", payload: "length < limit ? ALLOW : 429", complexity: "O(1)" },
    ],
    algorithmFlowchart: [
      { id: "f1", label: "Incoming Request(tenant, now)", kind: "start", next: [{ targetId: "f2" }] },
      { id: "f2", label: "Evict timestamps < now - window", kind: "process", next: [{ targetId: "f3" }] },
      {
        id: "f3",
        label: "Queue size < limit?",
        kind: "decision",
        next: [
          { label: "Yes", targetId: "f4" },
          { label: "No", targetId: "f5" },
        ],
      },
      { id: "f4", label: "Push now & Allow (200)", kind: "end", next: [] },
      { id: "f5", label: "Reject with Retry-After (429)", kind: "end", next: [] },
    ],
    dsaOperationMapping: [
      {
        operation: "Locate tenant window",
        dataStructure: "Hash Map",
        timeComplexity: "O(1)",
        spaceComplexity: "O(T * L)",
        invariant: "Each active tenant maps to a monotonically increasing timestamp queue.",
      },
      {
        operation: "Expire stale hits",
        dataStructure: "FIFO Queue / Deque",
        timeComplexity: "O(1) amortized",
        spaceComplexity: "O(L)",
        invariant: "Each timestamp is enqueued once and dequeued at most once.",
      },
      {
        operation: "Enforce burst cap",
        dataStructure: "Sliding Window Counter",
        timeComplexity: "O(1)",
        spaceComplexity: "O(1)",
        invariant: "Queue length never exceeds configured limit + 0.",
      },
    ],
  },
};

export function buildProjectArchitecture(
  slug: string,
  customNotes?: Record<string, unknown> | null,
): ProjectArchitectureSpec {
  const catalogItem =
    DSA_CONCEPT_PROJECT_CATALOG.find((p) => p.slug === slug) ??
    DSA_CONCEPT_PROJECT_CATALOG[0];

  const preset = ARCHITECTURE_SPECS[catalogItem.slug];

  const baseSpec: ProjectArchitectureSpec = preset
    ? {
        version: PROJECT_ARCHITECTURE_VERSION,
        slug: catalogItem.slug,
        title: catalogItem.title,
        level: catalogItem.level,
        ...preset,
      }
    : {
        version: PROJECT_ARCHITECTURE_VERSION,
        slug: catalogItem.slug,
        title: catalogItem.title,
        level: catalogItem.level,
        overview: `${catalogItem.summary} ${catalogItem.whyThisProject}`,
        layers: [
          {
            id: "interface",
            name: "Public API & Validation Layer",
            responsibility: "Accepts inputs, validates invariants, and exposes clean operations.",
            components: ["Input Validator", "Public Interface"],
          },
          {
            id: "core-dsa",
            name: "Core Algorithmic Engine",
            responsibility: `Executes primary ${catalogItem.dsaConcepts.join(" + ")} operations.`,
            components: catalogItem.dsaConcepts,
          },
          {
            id: "observability",
            name: "Telemetry & Edge-Case Guard",
            responsibility: "Tracks latency, memory footprint, and boundary conditions.",
            components: ["Complexity Counters", "Boundary Assertions"],
          },
        ],
        dataFlow: [
          { step: 1, from: "Caller", to: "API Layer", payload: "Operation request", complexity: "O(1)" },
          {
            step: 2,
            from: "API Layer",
            to: `${catalogItem.dsaConcepts[0] ?? "Core Structure"}`,
            payload: "Index / lookup / mutate",
            complexity: "O(log N) / O(1)",
          },
          { step: 3, from: "Core Engine", to: "Caller", payload: "Result + complexity trace", complexity: "O(1)" },
        ],
        algorithmFlowchart: [
          { id: "f1", label: `Start ${catalogItem.title} operation`, kind: "start", next: [{ targetId: "f2" }] },
          { id: "f2", label: "Validate bounds & normalize key", kind: "process", next: [{ targetId: "f3" }] },
          {
            id: "f3",
            label: `Execute ${catalogItem.dsaConcepts[0] ?? "DSA"} invariant check`,
            kind: "decision",
            next: [
              { label: "Hit / Valid", targetId: "f4" },
              { label: "Miss / Rebalance", targetId: "f5" },
            ],
          },
          { id: "f4", label: "Update state & return result", kind: "end", next: [] },
          { id: "f5", label: "Apply fallback / rebalance structure", kind: "process", next: [{ targetId: "f4" }] },
        ],
        dsaOperationMapping: catalogItem.dsaConcepts.map((concept, idx) => ({
          operation: catalogItem.milestones[idx] ?? `Core ${concept} step`,
          dataStructure: concept,
          timeComplexity: idx === 0 ? "O(1) / O(log N)" : "O(N log N) worst-case",
          spaceComplexity: "O(N)",
          invariant: `${concept} preserves deterministic ordering and bounded memory.`,
        })),
      };

  if (customNotes && typeof customNotes === "object") {
    return {
      ...baseSpec,
      ...(typeof customNotes.overview === "string" && customNotes.overview.trim()
        ? { overview: customNotes.overview.trim() }
        : {}),
    };
  }

  return baseSpec;
}
