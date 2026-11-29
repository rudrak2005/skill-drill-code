import vm from "node:vm";
import { DSA_CONCEPT_PROJECT_CATALOG } from "./projects.utils.js";

export const PROJECT_BUILDER_VERSION = "day63-project-builder-v1";

export interface BuilderStepSpec {
  stepIndex: number;
  title: string;
  objective: string;
  checkpointCriteria: string;
  starterCode: string;
  sampleTestCode: string;
}

export interface BuilderProjectSpec {
  version: string;
  slug: string;
  title: string;
  level: string;
  steps: BuilderStepSpec[];
}

export interface BuilderRunResult {
  passed: boolean;
  logs: string[];
  returnValue: string;
  error?: string;
  durationMs: number;
}

export interface BuilderAiReview {
  score: number;
  verdict: "READY" | "NEEDS_REFINEMENT";
  strengths: string[];
  suggestions: string[];
  summary: string;
  providerUsed: string;
}

export function getBuilderSpecForProject(slug: string): BuilderProjectSpec {
  const item =
    DSA_CONCEPT_PROJECT_CATALOG.find((p) => p.slug === slug) ??
    DSA_CONCEPT_PROJECT_CATALOG[0];

  if (item.slug === "lru-cache-engine") {
    return {
      version: PROJECT_BUILDER_VERSION,
      slug: item.slug,
      title: item.title,
      level: item.level,
      steps: [
        {
          stepIndex: 0,
          title: "Step 1: Doubly Linked List Node & Sentinels",
          objective: "Create Node(key, val) and wire head/tail sentinel pointers.",
          checkpointCriteria: "Node links support O(1) insertAfterHead and removeNode.",
          starterCode: `class Node {
  constructor(key = null, val = null) {
    this.key = key;
    this.val = val;
    this.prev = null;
    this.next = null;
  }
}

class LRUCache {
  constructor(capacity = 2) {
    this.capacity = capacity;
    this.map = new Map();
    this.head = new Node();
    this.tail = new Node();
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }
}`,
          sampleTestCode: `const c = new LRUCache(2);
console.log("Initialized capacity:", c.capacity);
return c.head.next === c.tail && c.tail.prev === c.head;`,
        },
        {
          stepIndex: 1,
          title: "Step 2: O(1) Get & Put with Eviction",
          objective: "Implement get(key) promotion and put(key, val) tail eviction.",
          checkpointCriteria: "Evicts least recently used key when capacity is exceeded.",
          starterCode: `class Node {
  constructor(key = null, val = null) {
    this.key = key;
    this.val = val;
    this.prev = null;
    this.next = null;
  }
}

class LRUCache {
  constructor(capacity = 2) {
    this.capacity = capacity;
    this.map = new Map();
    this.head = new Node();
    this.tail = new Node();
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }
  _remove(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
  }
  _addFront(node) {
    node.next = this.head.next;
    node.prev = this.head;
    this.head.next.prev = node;
    this.head.next = node;
  }
  get(key) {
    if (!this.map.has(key)) return -1;
    const node = this.map.get(key);
    this._remove(node);
    this._addFront(node);
    return node.val;
  }
  put(key, val) {
    if (this.map.has(key)) {
      const node = this.map.get(key);
      node.val = val;
      this._remove(node);
      this._addFront(node);
      return;
    }
    if (this.map.size >= this.capacity) {
      const lru = this.tail.prev;
      this._remove(lru);
      this.map.delete(lru.key);
    }
    const node = new Node(key, val);
    this.map.set(key, node);
    this._addFront(node);
  }
}`,
          sampleTestCode: `const cache = new LRUCache(2);
cache.put("a", 1);
cache.put("b", 2);
cache.get("a");
cache.put("c", 3);
console.log("get(b):", cache.get("b"), "get(a):", cache.get("a"));
return cache.get("b") === -1 && cache.get("a") === 1;`,
        },
        {
          stepIndex: 2,
          title: "Step 3: Hit/Miss Telemetry & Inspection",
          objective: "Track cache hits, misses, and hit-rate percentage.",
          checkpointCriteria: "getStats() returns accurate hits, misses, and size.",
          starterCode: `class LRUCacheWithMetrics {
  constructor(capacity = 2) {
    this.capacity = capacity;
    this.store = new Map();
    this.hits = 0;
    this.misses = 0;
  }
  get(key) {
    if (!this.store.has(key)) {
      this.misses += 1;
      return -1;
    }
    const val = this.store.get(key);
    this.store.delete(key);
    this.store.set(key, val);
    this.hits += 1;
    return val;
  }
  put(key, val) {
    if (this.store.has(key)) this.store.delete(key);
    else if (this.store.size >= this.capacity) {
      const oldest = this.store.keys().next().value;
      this.store.delete(oldest);
    }
    this.store.set(key, val);
  }
  getStats() {
    return { size: this.store.size, hits: this.hits, misses: this.misses };
  }
}`,
          sampleTestCode: `const c = new LRUCacheWithMetrics(2);
c.put("x", 10);
c.get("x");
c.get("y");
const stats = c.getStats();
console.log("Stats:", JSON.stringify(stats));
return stats.hits === 1 && stats.misses === 1;`,
        },
      ],
    };
  }

  return {
    version: PROJECT_BUILDER_VERSION,
    slug: item.slug,
    title: item.title,
    level: item.level,
    steps: item.milestones.map((milestone, idx) => ({
      stepIndex: idx,
      title: `Step ${idx + 1}: ${milestone}`,
      objective: milestone,
      checkpointCriteria: `Verify ${item.dsaConcepts[idx % item.dsaConcepts.length] ?? "core"} invariants pass inspection.`,
      starterCode: `// ${item.title} — Step ${idx + 1}: ${milestone}
function runStep(input = [1, 2, 3]) {
  // Implement ${item.dsaConcepts.join(" + ")} logic
  return { step: ${idx + 1}, count: input.length, ok: true };
}`,
      sampleTestCode: `const out = runStep([10, 20, 30]);
console.log("Step output:", JSON.stringify(out));
return out.ok === true && out.count === 3;`,
    })),
  };
}

export function executeBuilderCode(
  userCode: string,
  sampleTestCode: string,
): BuilderRunResult {
  const started = Date.now();
  const logs: string[] = [];

  const sandboxConsole = {
    log: (...args: unknown[]) => {
      logs.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
    },
  };

  try {
    const wrapped = `(function() {\n${userCode}\n${sampleTestCode}\n})()`;
    const context = vm.createContext({ console: sandboxConsole });
    const result = vm.runInContext(wrapped, context, { timeout: 500 });
    return {
      passed: result === true,
      logs,
      returnValue: String(result),
      durationMs: Date.now() - started,
    };
  } catch (err) {
    return {
      passed: false,
      logs,
      returnValue: "undefined",
      error: err instanceof Error ? err.message : "Execution error",
      durationMs: Date.now() - started,
    };
  }
}

export function buildDeterministicCodeReview(input: {
  title: string;
  stepTitle: string;
  code: string;
  runResult: BuilderRunResult;
}): BuilderAiReview {
  const hasClassOrFn = /class\s+|function\s+|=>/.test(input.code);
  const hasGuard = /if\s*\(/.test(input.code);
  const score = Math.min(
    100,
    Math.round(
      (input.runResult.passed ? 65 : 35) +
        (hasClassOrFn ? 15 : 5) +
        (hasGuard ? 15 : 5),
    ),
  );

  const strengths: string[] = [];
  const suggestions: string[] = [];

  if (input.runResult.passed) {
    strengths.push("Checkpoint verification passed within execution budget.");
  } else {
    suggestions.push("Fix failing assertion or runtime error before advancing.");
  }
  if (hasGuard) {
    strengths.push("Includes explicit boundary/conditional guards.");
  } else {
    suggestions.push("Add explicit edge-case guards for empty/capacity-zero inputs.");
  }

  return {
    score,
    verdict: score >= 75 && input.runResult.passed ? "READY" : "NEEDS_REFINEMENT",
    strengths,
    suggestions,
    summary: `Reviewed ${input.stepTitle} for ${input.title}: score ${score}/100 (${input.runResult.passed ? "tests passed" : "tests failed"}).`,
    providerUsed: "deterministic-builder-reviewer",
  };
}
