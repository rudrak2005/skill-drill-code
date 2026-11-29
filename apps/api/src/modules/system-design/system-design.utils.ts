export const SYSTEM_DESIGN_CANVAS_VERSION = "day56-system-design-canvas-v1";

export type CanvasComponentType =
  | "client"
  | "api"
  | "service"
  | "db"
  | "cache"
  | "queue"
  | "storage"
  | "search"
  | "load_balancer"
  | "external_provider"
  | "monitoring";

export interface CanvasPaletteItem {
  type: CanvasComponentType;
  label: string;
  category: "Ingress" | "Compute" | "Data" | "Observability & External";
  defaultNotes: string;
}

export interface CanvasNode {
  id: string;
  type: CanvasComponentType;
  label: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  shape?: "card" | "pill" | "cylinder" | "gateway" | "dashed";
  notes?: string;
}

export interface CanvasEdge {
  id: string;
  sourceId: string;
  targetId: string;
  label?: string;
}

export const CANVAS_COMPONENT_PALETTE: CanvasPaletteItem[] = [
  {
    type: "client",
    label: "Client",
    category: "Ingress",
    defaultNotes: "Web browser, mobile app, or external consumer.",
  },
  {
    type: "load_balancer",
    label: "Load Balancer",
    category: "Ingress",
    defaultNotes: "Distributes L4/L7 traffic across API instances with health checks.",
  },
  {
    type: "api",
    label: "API Gateway",
    category: "Ingress",
    defaultNotes: "Handles auth, rate limiting, routing, and request validation.",
  },
  {
    type: "service",
    label: "Service",
    category: "Compute",
    defaultNotes: "Stateless application or background worker service.",
  },
  {
    type: "db",
    label: "Database",
    category: "Data",
    defaultNotes: "Primary relational or NoSQL store with replication/sharding.",
  },
  {
    type: "cache",
    label: "Cache",
    category: "Data",
    defaultNotes: "In-memory Redis/Memcached layer for low-latency reads.",
  },
  {
    type: "queue",
    label: "Queue",
    category: "Compute",
    defaultNotes: "Async message broker (Kafka/SQS/RabbitMQ) for decoupling.",
  },
  {
    type: "storage",
    label: "Storage",
    category: "Data",
    defaultNotes: "Object/Blob storage (S3/GCS) for media and static assets.",
  },
  {
    type: "search",
    label: "Search",
    category: "Data",
    defaultNotes: "Full-text inverted index (Elasticsearch/OpenSearch).",
  },
  {
    type: "external_provider",
    label: "External Provider",
    category: "Observability & External",
    defaultNotes: "Third-party API (Stripe, OAuth, Email/SMS, LLM).",
  },
  {
    type: "monitoring",
    label: "Monitoring",
    category: "Observability & External",
    defaultNotes: "Metrics, distributed tracing, logs, and alerting.",
  },
];

export const DEFAULT_CANVAS_NODES: CanvasNode[] = [
  { id: "n1", type: "client", label: "Web & Mobile Client", x: 60, y: 160 },
  { id: "n2", type: "load_balancer", label: "Load Balancer", x: 260, y: 160 },
  { id: "n3", type: "api", label: "API Gateway", x: 460, y: 160 },
  { id: "n4", type: "service", label: "Core Service", x: 660, y: 100 },
  { id: "n5", type: "cache", label: "Redis Cache", x: 660, y: 240 },
  { id: "n6", type: "db", label: "Primary DB", x: 860, y: 100 },
  { id: "n7", type: "monitoring", label: "Monitoring", x: 460, y: 310 },
];

export const DEFAULT_CANVAS_EDGES: CanvasEdge[] = [
  { id: "e1", sourceId: "n1", targetId: "n2", label: "HTTPS" },
  { id: "e2", sourceId: "n2", targetId: "n3", label: "TLS" },
  { id: "e3", sourceId: "n3", targetId: "n4", label: "REST/gRPC" },
  { id: "e4", sourceId: "n4", targetId: "n5", label: "Read-through" },
  { id: "e5", sourceId: "n4", targetId: "n6", label: "SQL" },
  { id: "e6", sourceId: "n3", targetId: "n7", label: "Metrics" },
];

export function slugifyCanvasTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "design"}-${suffix}`;
}

// --- Day 57: Diagram Editor (Groups, Versions, Share) ---

export const DIAGRAM_EDITOR_VERSION = "day57-diagram-editor-v1";

export interface CanvasGroup {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

// --- Day 58: AI System Design Scoring (12 Dimensions) ---

export const SYSTEM_DESIGN_SCORING_VERSION = "day58-system-design-scoring-v1";

export const SYSTEM_DESIGN_DIMENSIONS = [
  "requirements",
  "architecture",
  "apis",
  "dataModel",
  "scalability",
  "reliability",
  "security",
  "caching",
  "queues",
  "failures",
  "observability",
  "tradeOffs",
] as const;

export type SystemDesignDimension = (typeof SYSTEM_DESIGN_DIMENSIONS)[number];

export interface SystemDesignScorecard {
  overallScore: number;
  dimensionScores: Record<SystemDesignDimension, number>;
  strengths: string[];
  gaps: string[];
  recommendations: string[];
}

export function computeDeterministicSystemScore(input: {
  title: string;
  notesText?: string | null;
  designBrief?: string | null;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  groups?: CanvasGroup[];
}): SystemDesignScorecard {
  const nodeTypes = new Set(input.nodes.map((n) => n.type));
  const combinedText = `${input.title} ${input.notesText || ""} ${input.designBrief || ""} ${input.nodes
    .map((n) => `${n.label} ${n.notes || ""}`)
    .join(" ")}`.toLowerCase();

  const hasKeyword = (...words: string[]) => words.some((w) => combinedText.includes(w));

  const reqScore = hasKeyword("dau", "rps", "qps", "latency", "requirement", "sla", "throughput")
    ? 85
    : input.notesText && input.notesText.length > 40
    ? 70
    : 45;

  const archScore = Math.min(
    100,
    30 + input.nodes.length * 8 + input.edges.length * 5 + ((input.groups?.length || 0) > 0 ? 10 : 0),
  );

  const apiScore = nodeTypes.has("api")
    ? hasKeyword("rest", "grpc", "graphql", "endpoint", "post", "get", "rate")
      ? 88
      : 72
    : 40;

  const dataModelScore = nodeTypes.has("db")
    ? hasKeyword("sql", "nosql", "schema", "shard", "index", "partition", "table")
      ? 86
      : 70
    : 35;

  const scalabilityScore =
    (nodeTypes.has("load_balancer") ? 45 : 15) +
    (nodeTypes.has("cache") ? 20 : 0) +
    (nodeTypes.has("queue") ? 15 : 0) +
    (hasKeyword("horizontal", "replica", "shard", "autoscale") ? 20 : 5);

  const reliabilityScore =
    (nodeTypes.has("load_balancer") ? 35 : 15) +
    (nodeTypes.has("monitoring") ? 25 : 0) +
    (hasKeyword("failover", "redundan", "replica", "multi-az", "backup") ? 35 : 15);

  const securityScore = hasKeyword("auth", "jwt", "oauth", "tls", "https", "waf", "rate limit")
    ? 85
    : nodeTypes.has("api")
    ? 60
    : 40;

  const cachingScore = nodeTypes.has("cache")
    ? hasKeyword("redis", "memcached", "ttl", "eviction", "read-through", "write-through")
      ? 90
      : 75
    : 25;

  const queuesScore = nodeTypes.has("queue")
    ? hasKeyword("kafka", "sqs", "rabbitmq", "async", "dlq", "worker")
      ? 90
      : 75
    : 30;

  const failuresScore = hasKeyword("retry", "circuit", "dlq", "timeout", "fallback", "graceful")
    ? 85
    : nodeTypes.has("queue") || nodeTypes.has("load_balancer")
    ? 55
    : 35;

  const observabilityScore = nodeTypes.has("monitoring")
    ? hasKeyword("metric", "trace", "log", "alert", "prometheus", "grafana")
      ? 90
      : 75
    : 25;

  const tradeOffsScore = hasKeyword("trade-off", "tradeoff", "cap", "consistency", "availability", "vs")
    ? 85
    : input.notesText && input.notesText.length > 80
    ? 65
    : 40;

  const dimensionScores: Record<SystemDesignDimension, number> = {
    requirements: Math.min(100, reqScore),
    architecture: Math.min(100, archScore),
    apis: Math.min(100, apiScore),
    dataModel: Math.min(100, dataModelScore),
    scalability: Math.min(100, scalabilityScore),
    reliability: Math.min(100, reliabilityScore),
    security: Math.min(100, securityScore),
    caching: Math.min(100, cachingScore),
    queues: Math.min(100, queuesScore),
    failures: Math.min(100, failuresScore),
    observability: Math.min(100, observabilityScore),
    tradeOffs: Math.min(100, tradeOffsScore),
  };

  const vals = Object.values(dimensionScores);
  const overallScore = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);

  const strengths: string[] = [];
  const gaps: string[] = [];
  const recommendations: string[] = [];

  if (nodeTypes.has("load_balancer")) strengths.push("Traffic distribution via Load Balancer.");
  else gaps.push("Missing Load Balancer for horizontal scaling and failover.");

  if (nodeTypes.has("cache")) strengths.push("Caching layer included to reduce database read pressure.");
  else recommendations.push("Add a Redis/Memcached cache for hot-key reads and specify TTL/eviction.");

  if (nodeTypes.has("queue")) strengths.push("Asynchronous Queue decouples heavy background workloads.");
  else recommendations.push("Consider a Message Queue (Kafka/SQS) with DLQ for async resilience.");

  if (nodeTypes.has("monitoring")) strengths.push("Observability & Monitoring component present.");
  else gaps.push("No Monitoring/Observability component for metrics, logs, and alerts.");

  if (!hasKeyword("trade-off", "tradeoff", "consistency", "availability")) {
    recommendations.push("Document explicit trade-offs (e.g. SQL vs NoSQL, consistency vs latency) in Design Notes.");
  }

  if (strengths.length === 0) {
    strengths.push("Initial component topology established on canvas.");
  }

  return {
    overallScore,
    dimensionScores,
    strengths,
    gaps,
    recommendations,
  };
}

export function buildSystemDesignScoringPrompt(input: {
  title: string;
  designBrief?: string | null;
  notesText?: string | null;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  groups?: CanvasGroup[];
}): { systemPrompt: string; userPrompt: string } {
  const systemPrompt =
    "You are a Principal Systems Architect evaluating a system design diagram. Return ONLY valid JSON with keys: overallScore (0-100 integer), dimensionScores (object with integer scores 0-100 for: requirements, architecture, apis, dataModel, scalability, reliability, security, caching, queues, failures, observability, tradeOffs), strengths (string[]), gaps (string[]), recommendations (string[]).";

  const userPrompt = JSON.stringify({
    title: input.title,
    designBrief: input.designBrief || "General scalable distributed system",
    notes: input.notesText || "",
    nodes: input.nodes,
    edges: input.edges,
    groups: input.groups || [],
  });

  return { systemPrompt, userPrompt };
}

// --- Diagram Editor AI Copilot ---

export interface DiagramAssistResult {
  reply: string;
  provider: string;
  proposedDiagram?: {
    title?: string;
    nodes: CanvasNode[];
    edges: CanvasEdge[];
    groups: CanvasGroup[];
    notesText?: string;
  };
}

export function generateDeterministicDiagramAssist(input: {
  prompt: string;
  currentNodes: CanvasNode[];
  currentEdges: CanvasEdge[];
  currentGroups: CanvasGroup[];
  notesText?: string;
}): DiagramAssistResult {
  const q = input.prompt.toLowerCase();

  if (q.includes("url") || q.includes("shortener") || q.includes("bitly")) {
    return {
      reply:
        "Generated a high-scale URL Shortener architecture with a Load Balancer, API Gateway, Read/Write Services, Redis Cache (for 80/20 hot redirects), Primary DB (NoSQL/Sharded SQL), and Monitoring.",
      provider: "diagram-copilot-fallback",
      proposedDiagram: {
        title: "URL Shortener (100M DAU)",
        nodes: [
          { id: "c1", type: "client", label: "Browser / Mobile", x: 50, y: 180, width: 156, height: 62, shape: "pill" },
          { id: "lb1", type: "load_balancer", label: "Load Balancer", x: 250, y: 180, width: 156, height: 62, shape: "gateway" },
          { id: "api1", type: "api", label: "API Gateway", x: 450, y: 180, width: 156, height: 62, shape: "gateway" },
          { id: "svc1", type: "service", label: "Shorten & Redirect Svc", x: 660, y: 110, width: 170, height: 62, shape: "card" },
          { id: "cache1", type: "cache", label: "Redis Hot Cache", x: 660, y: 260, width: 160, height: 62, shape: "dashed" },
          { id: "db1", type: "db", label: "Sharded Key-Value DB", x: 900, y: 110, width: 170, height: 66, shape: "cylinder" },
          { id: "q1", type: "queue", label: "Analytics Queue", x: 900, y: 260, width: 160, height: 60, shape: "pill" },
          { id: "mon1", type: "monitoring", label: "Metrics & Alerts", x: 450, y: 340, width: 156, height: 62, shape: "card" },
        ],
        edges: [
          { id: "e1", sourceId: "c1", targetId: "lb1", label: "HTTPS" },
          { id: "e2", sourceId: "lb1", targetId: "api1", label: "TLS" },
          { id: "e3", sourceId: "api1", targetId: "svc1", label: "REST" },
          { id: "e4", sourceId: "svc1", targetId: "cache1", label: "Read-through" },
          { id: "e5", sourceId: "svc1", targetId: "db1", label: "Persist" },
          { id: "e6", sourceId: "svc1", targetId: "q1", label: "Click events" },
          { id: "e7", sourceId: "api1", targetId: "mon1", label: "Telemetry" },
        ],
        groups: [
          { id: "g1", title: "Edge & Gateway", x: 30, y: 130, width: 595, height: 150 },
          { id: "g2", title: "Compute & Data Tier", x: 640, y: 80, width: 450, height: 270 },
        ],
        notesText:
          "Requirements: 100M DAU, 100:1 read/write ratio, <50ms p95 redirect.\nAPIs: POST /v1/shorten, GET /:shortCode (302).\nTrade-offs: Base62 encoding + Redis LRU cache handles read spikes cleanly.",
      },
    };
  }

  if (q.includes("chat") || q.includes("whatsapp") || q.includes("messaging") || q.includes("websocket")) {
    return {
      reply:
        "Generated a real-time Chat Architecture using WebSocket Gateways, a Message Queue (Kafka) for fan-out, Presence Cache (Redis), Persistent Message DB, and Object Storage for media.",
      provider: "diagram-copilot-fallback",
      proposedDiagram: {
        title: "Real-Time Chat System",
        nodes: [
          { id: "c1", type: "client", label: "Mobile / Web Client", x: 50, y: 180, width: 160, height: 62, shape: "pill" },
          { id: "lb1", type: "load_balancer", label: "WS Load Balancer", x: 250, y: 180, width: 160, height: 62, shape: "gateway" },
          { id: "svc1", type: "service", label: "WebSocket Gateway", x: 460, y: 180, width: 165, height: 62, shape: "card" },
          { id: "q1", type: "queue", label: "Kafka Message Bus", x: 680, y: 180, width: 165, height: 62, shape: "pill" },
          { id: "cache1", type: "cache", label: "Redis Presence", x: 460, y: 310, width: 160, height: 60, shape: "dashed" },
          { id: "db1", type: "db", label: "Cassandra Messages", x: 900, y: 110, width: 170, height: 66, shape: "cylinder" },
          { id: "st1", type: "storage", label: "S3 Media Storage", x: 900, y: 250, width: 165, height: 66, shape: "cylinder" },
        ],
        edges: [
          { id: "e1", sourceId: "c1", targetId: "lb1", label: "WSS" },
          { id: "e2", sourceId: "lb1", targetId: "svc1", label: "Sticky WS" },
          { id: "e3", sourceId: "svc1", targetId: "q1", label: "Publish" },
          { id: "e4", sourceId: "svc1", targetId: "cache1", label: "Online status" },
          { id: "e5", sourceId: "q1", targetId: "db1", label: "Persist" },
          { id: "e6", sourceId: "svc1", targetId: "st1", label: "Media URL" },
        ],
        groups: [
          { id: "g1", title: "Real-Time Connection Layer", x: 230, y: 130, width: 415, height: 260 },
        ],
        notesText:
          "Requirements: Real-time <100ms delivery, ordered per conversation.\nTrade-offs: Cassandra partitioned by (channel_id, message_id) scales writes horizontally.",
      },
    };
  }

  if (q.includes("add") && (q.includes("cache") || q.includes("queue") || q.includes("redis") || q.includes("kafka"))) {
    const nextNodes = [...input.currentNodes];
    const nextEdges = [...input.currentEdges];
    const svc = nextNodes.find((n) => n.type === "service" || n.type === "api") || nextNodes[0];

    if (!nextNodes.some((n) => n.type === "cache")) {
      const cid = `cache-${Date.now().toString(36)}`;
      nextNodes.push({
        id: cid,
        type: "cache",
        label: "Redis Cache",
        x: (svc?.x ?? 400) + 180,
        y: (svc?.y ?? 160) - 90,
        width: 156,
        height: 62,
        shape: "dashed",
      });
      if (svc) nextEdges.push({ id: `ec-${Date.now()}`, sourceId: svc.id, targetId: cid, label: "Read-through" });
    }
    if (!nextNodes.some((n) => n.type === "queue")) {
      const qid = `queue-${Date.now().toString(36)}`;
      nextNodes.push({
        id: qid,
        type: "queue",
        label: "Kafka Queue",
        x: (svc?.x ?? 400) + 180,
        y: (svc?.y ?? 160) + 90,
        width: 156,
        height: 60,
        shape: "pill",
      });
      if (svc) nextEdges.push({ id: `eq-${Date.now()}`, sourceId: svc.id, targetId: qid, label: "Async event" });
    }

    return {
      reply: "Added Redis Cache (for read latency) and Kafka Queue (for async decoupling) connected to your compute tier.",
      provider: "diagram-copilot-fallback",
      proposedDiagram: {
        nodes: nextNodes,
        edges: nextEdges,
        groups: input.currentGroups,
      },
    };
  }

  // General architectural review / advice on current diagram
  const types = new Set(input.currentNodes.map((n) => n.type));
  const missing: string[] = [];
  if (!types.has("load_balancer")) missing.push("Load Balancer");
  if (!types.has("cache")) missing.push("Cache (Redis)");
  if (!types.has("queue")) missing.push("Message Queue");
  if (!types.has("monitoring")) missing.push("Monitoring");

  return {
    reply:
      missing.length > 0
        ? `Your diagram currently has ${input.currentNodes.length} components and ${input.currentEdges.length} connections. To improve scalability & reliability, consider adding: ${missing.join(", ")}. You can also ask me: "Design a URL Shortener" or "Add Cache and Queue".`
        : `Your diagram has strong coverage (${input.currentNodes.length} components, ${input.currentEdges.length} links) including Load Balancing, Caching, Queuing, and Monitoring. Click "▶ Run flow" to trace the request path or "Score architecture" for a 12-dimension review.`,
    provider: "diagram-copilot-fallback",
  };
}


