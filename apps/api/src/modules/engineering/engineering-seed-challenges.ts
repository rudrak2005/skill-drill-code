export interface EngineeringProjectFile {
  path: string;
  language: string;
  content: string;
  readOnly?: boolean;
}

export interface EngineeringTestCaseSpec {
  id: string;
  name: string;
  description: string;
  runner: "node-assert" | "python-unittest";
  testCode: string;
}

export interface SeedEngineeringChallenge {
  slug: string;
  title: string;
  description: string;
  category:
    | "DEBUGGING"
    | "CODE_UNDERSTANDING"
    | "REFACTORING"
    | "PERFORMANCE"
    | "TESTING"
    | "SECURITY"
    | "ARCHITECTURE";
  difficulty: "ROOKIE" | "CORE" | "ELITE" | "APEX" | "QUANTUM" | "MINDBEND";
  language: string;
  estimatedMinutes: number;
  skillsTested: string[];
  aiPolicy: "DISABLED" | "ASSISTED" | "AGENT_ALLOWED";
  timeLimitSeconds: number;
  memoryLimitMb: number;
  setupInstructions: string;
  taskInstructions: string;
  evaluationCriteria: string[];
  baselineFiles: EngineeringProjectFile[];
  publicTests: EngineeringTestCaseSpec[];
  hiddenTests: EngineeringTestCaseSpec[];
  referencePatch: string;
}

export const INITIAL_ENGINEERING_CHALLENGES: SeedEngineeringChallenge[] = [
  {
    slug: "ecommerce-cart-pricing-bug",
    title: "E-commerce: Incorrect Cart Discount & Tax Calculation",
    description:
      "Production checkout reports show negative totals when stackable percentage coupons and fixed-amount vouchers are combined, plus floating-point rounding drift on multi-quantity line items.",
    category: "DEBUGGING",
    difficulty: "CORE",
    language: "javascript",
    estimatedMinutes: 35,
    skillsTested: ["Debugging", "Edge Cases", "Financial Arithmetic", "Unit Testing"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Open src/cart.js and run public tests using the workspace test runner.",
    taskInstructions:
      "1. Work in integer cents internally to avoid IEEE-754 floating-point drift.\n2. Apply percentage discounts before fixed-amount vouchers.\n3. Clamp discounted subtotal at 0 cents before calculating tax.\n4. Reject negative quantities or negative unit prices with an Error.",
    evaluationCriteria: [
      "Zero floating-point precision errors across fractional prices",
      "Total never drops below zero regardless of voucher value",
      "Invalid item quantities/prices throw explicit validation errors",
    ],
    baselineFiles: [
      {
        path: "src/cart.js",
        language: "javascript",
        content: `export function calculateCartTotal(items, options = {}) {
  const { percentDiscount = 0, fixedVoucher = 0, taxRate = 0.08 } = options;

  let subtotal = 0;
  for (const item of items) {
    subtotal += item.unitPrice * item.quantity;
  }

  // BUG: fixed voucher applied before percent discount and no floor at 0
  const afterVoucher = subtotal - fixedVoucher;
  const discounted = afterVoucher * (1 - percentDiscount / 100);
  const tax = discounted * taxRate;
  return Number((discounted + tax).toFixed(2));
}
`,
      },
      {
        path: "test/cart.public.test.js",
        language: "javascript",
        readOnly: true,
        content: `import assert from "node:assert/strict";
import { calculateCartTotal } from "../src/cart.js";

assert.equal(calculateCartTotal([{ unitPrice: 19.99, quantity: 2 }], { taxRate: 0.1 }), 43.98);
assert.equal(calculateCartTotal([{ unitPrice: 50, quantity: 1 }], { percentDiscount: 20, fixedVoucher: 10, taxRate: 0 }), 30);
`,
      },
    ],
    publicTests: [
      {
        id: "cart-pub-1",
        name: "Basic subtotal + tax",
        description: "Calculates two $19.99 items with 10% tax accurately.",
        runner: "node-assert",
        testCode: `assert.equal(calculateCartTotal([{ unitPrice: 19.99, quantity: 2 }], { taxRate: 0.1 }), 43.98);`,
      },
      {
        id: "cart-pub-2",
        name: "Percentage before fixed voucher",
        description: "Applies 20% off $50 ($40) then $10 voucher -> $30.",
        runner: "node-assert",
        testCode: `assert.equal(calculateCartTotal([{ unitPrice: 50, quantity: 1 }], { percentDiscount: 20, fixedVoucher: 10, taxRate: 0 }), 30);`,
      },
    ],
    hiddenTests: [
      {
        id: "cart-hid-1",
        name: "Clamps negative total to 0",
        description: "Voucher exceeding discounted subtotal must return 0, not negative.",
        runner: "node-assert",
        testCode: `assert.equal(calculateCartTotal([{ unitPrice: 15, quantity: 1 }], { percentDiscount: 10, fixedVoucher: 100, taxRate: 0.18 }), 0);`,
      },
      {
        id: "cart-hid-2",
        name: "Rejects negative quantity",
        description: "Throws on negative item quantity.",
        runner: "node-assert",
        testCode: `assert.throws(() => calculateCartTotal([{ unitPrice: 10, quantity: -2 }]));`,
      },
    ],
    referencePatch: `export function calculateCartTotal(items, options = {}) {
  const { percentDiscount = 0, fixedVoucher = 0, taxRate = 0.08 } = options;
  if (!Array.isArray(items)) throw new Error("Items must be an array");
  let subtotalCents = 0;
  for (const item of items) {
    if (!Number.isFinite(item.unitPrice) || item.unitPrice < 0 || !Number.isInteger(item.quantity) || item.quantity < 0) {
      throw new Error("Invalid cart item");
    }
    subtotalCents += Math.round(item.unitPrice * 100) * item.quantity;
  }
  const afterPercentCents = Math.round(subtotalCents * (1 - Math.max(0, Math.min(100, percentDiscount)) / 100));
  const discountedCents = Math.max(0, afterPercentCents - Math.round(Math.max(0, fixedVoucher) * 100));
  const taxCents = Math.round(discountedCents * Math.max(0, taxRate));
  return Number(((discountedCents + taxCents) / 100).toFixed(2));
}`,
  },
  {
    slug: "auth-session-validation-bypass",
    title: "Authentication: Session Expiration & Token Rotation Failure",
    description:
      "Expired and revoked sessions are still accepted when clock skew or missing revocation checks occur in the token verifier.",
    category: "SECURITY",
    difficulty: "ELITE",
    language: "javascript",
    estimatedMinutes: 40,
    skillsTested: ["Security", "Session Management", "Timing-Safe Verification", "Auth"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Inspect src/session-verifier.js and fix all authentication bypasses.",
    taskInstructions:
      "1. Reject missing, malformed, or revoked sessions.\n2. Enforce strict expiration (expiresAt <= now must fail).\n3. Compare token hashes using timingSafeEqual.\n4. Reject sessions whose user status is not ACTIVE.",
    evaluationCriteria: [
      "Revoked sessions are rejected",
      "Expired sessions at exact boundary are rejected",
      "Timing-safe digest comparison is used",
    ],
    baselineFiles: [
      {
        path: "src/session-verifier.js",
        language: "javascript",
        content: `export function verifySessionRecord(presentedHash, record, nowMs = Date.now()) {
  if (!record || !presentedHash) return false;
  // BUG 1: ignores revokedAt
  // BUG 2: uses < instead of <= for expiration
  // BUG 3: non-constant-time === comparison and ignores userStatus
  if (record.tokenHash === presentedHash && record.expiresAt > nowMs - 60000) {
    return true;
  }
  return false;
}
`,
      },
    ],
    publicTests: [
      {
        id: "auth-pub-1",
        name: "Accepts active unexpired session",
        description: "Valid active session returns true.",
        runner: "node-assert",
        testCode: `assert.equal(verifySessionRecord("abc123", { tokenHash: "abc123", expiresAt: 2000, revokedAt: null, userStatus: "ACTIVE" }, 1000), true);`,
      },
      {
        id: "auth-pub-2",
        name: "Rejects revoked session",
        description: "Session with revokedAt timestamp must return false.",
        runner: "node-assert",
        testCode: `assert.equal(verifySessionRecord("abc123", { tokenHash: "abc123", expiresAt: 2000, revokedAt: 1500, userStatus: "ACTIVE" }, 1000), false);`,
      },
    ],
    hiddenTests: [
      {
        id: "auth-hid-1",
        name: "Rejects exact-boundary expiration",
        description: "expiresAt === nowMs must fail.",
        runner: "node-assert",
        testCode: `assert.equal(verifySessionRecord("abc123", { tokenHash: "abc123", expiresAt: 1000, revokedAt: null, userStatus: "ACTIVE" }, 1000), false);`,
      },
      {
        id: "auth-hid-2",
        name: "Rejects suspended user",
        description: "Non-ACTIVE userStatus must fail.",
        runner: "node-assert",
        testCode: `assert.equal(verifySessionRecord("abc123", { tokenHash: "abc123", expiresAt: 2000, revokedAt: null, userStatus: "SUSPENDED" }, 1000), false);`,
      },
    ],
    referencePatch: `import { timingSafeEqual } from "node:crypto";
export function verifySessionRecord(presentedHash, record, nowMs = Date.now()) {
  if (!record || typeof presentedHash !== "string" || typeof record.tokenHash !== "string") return false;
  if (record.revokedAt != null) return false;
  if (record.userStatus !== "ACTIVE") return false;
  if (typeof record.expiresAt !== "number" || record.expiresAt <= nowMs) return false;
  const a = Buffer.from(presentedHash, "utf8");
  const b = Buffer.from(record.tokenHash, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}`,
  },
  {
    slug: "social-feed-n-plus-one-performance",
    title: "Social Media: Slow Feed Endpoint (N+1 Query & Fan-out Bottleneck)",
    description:
      "The home feed endpoint executes O(N) separate author/like lookups per post, causing P99 latency spikes under 500+ posts.",
    category: "PERFORMANCE",
    difficulty: "ELITE",
    language: "javascript",
    estimatedMinutes: 40,
    skillsTested: ["Performance", "Batching", "Indexing", "Complexity Analysis"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Optimize src/feed-service.js to eliminate N+1 store lookups.",
    taskInstructions:
      "1. Replace per-post author and like-count lookups with batched queries (getUsersByIds, getLikeCountsByPostIds).\n2. Preserve output shape and ordering.\n3. Ensure total store calls remain O(1) regardless of post count.",
    evaluationCriteria: [
      "Store lookup calls <= 3 for 500 posts",
      "Exact output parity with baseline",
      "Handles empty feed gracefully",
    ],
    baselineFiles: [
      {
        path: "src/feed-service.js",
        language: "javascript",
        content: `export async function buildFeed(posts, store) {
  const result = [];
  for (const post of posts) {
    const author = await store.getUserById(post.authorId);
    const likes = await store.getLikeCount(post.id);
    result.push({
      id: post.id,
      title: post.title,
      authorName: author?.name ?? "Unknown",
      likes,
    });
  }
  return result;
}
`,
      },
    ],
    publicTests: [
      {
        id: "feed-pub-1",
        name: "Returns enriched posts",
        description: "Maps authorName and likes accurately.",
        runner: "node-assert",
        testCode: `const feed = await buildFeed([{ id: "p1", title: "Hello", authorId: "u1" }], { getUsersByIds: async () => new Map([["u1", { name: "Ada" }]]), getLikeCountsByPostIds: async () => new Map([["p1", 7]]), getUserById: async () => ({ name: "Ada" }), getLikeCount: async () => 7 }); assert.deepEqual(feed, [{ id: "p1", title: "Hello", authorName: "Ada", likes: 7 }]);`,
      },
    ],
    hiddenTests: [
      {
        id: "feed-hid-1",
        name: "Uses batched lookups (O(1) store calls)",
        description: "Must not call getUserById/getLikeCount per post.",
        runner: "node-assert",
        testCode: `let singleCalls = 0; const posts = Array.from({ length: 100 }, (_, i) => ({ id: "p"+i, title: "T"+i, authorId: "u"+(i%5) })); await buildFeed(posts, { getUsersByIds: async () => new Map(), getLikeCountsByPostIds: async () => new Map(), getUserById: async () => { singleCalls++; return null; }, getLikeCount: async () => { singleCalls++; return 0; } }); assert.equal(singleCalls, 0);`,
      },
    ],
    referencePatch: `export async function buildFeed(posts, store) {
  if (!posts.length) return [];
  const authorIds = [...new Set(posts.map((p) => p.authorId))];
  const postIds = posts.map((p) => p.id);
  const [usersMap, likesMap] = await Promise.all([
    store.getUsersByIds(authorIds),
    store.getLikeCountsByPostIds(postIds),
  ]);
  return posts.map((post) => ({
    id: post.id,
    title: post.title,
    authorName: usersMap.get(post.authorId)?.name ?? "Unknown",
    likes: likesMap.get(post.id) ?? 0,
  }));
}`,
  },
  {
    slug: "url-shortener-collision-free-id",
    title: "URL Shortener: Duplicate Identifier Generation",
    description:
      "Random 4-char codes collide under concurrent requests and overwrite existing short links.",
    category: "DEBUGGING",
    difficulty: "CORE",
    language: "javascript",
    estimatedMinutes: 30,
    skillsTested: ["Concurrency", "Base62 Encoding", "Collision Handling"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Fix src/shortener.js so every distinct URL receives a unique deterministic or atomic code.",
    taskInstructions:
      "1. Never overwrite an existing code mapping.\n2. Use monotonic counter + base62 encoding or collision-checked generation.\n3. Validate URLs to allow only http: and https: schemes.",
    evaluationCriteria: ["Zero collisions across 1,000 creations", "Rejects javascript: or file: URLs"],
    baselineFiles: [
      {
        path: "src/shortener.js",
        language: "javascript",
        content: `export class UrlShortener {
  constructor() {
    this.map = new Map();
  }
  shorten(url) {
    const code = Math.floor(Math.random() * 10).toString();
    this.map.set(code, url);
    return code;
  }
  resolve(code) {
    return this.map.get(code) ?? null;
  }
}
`,
      },
    ],
    publicTests: [
      {
        id: "url-pub-1",
        name: "Shortens and resolves distinct URLs",
        description: "Two URLs map to distinct codes.",
        runner: "node-assert",
        testCode: `const s = new UrlShortener(); const c1 = s.shorten("https://a.com"); const c2 = s.shorten("https://b.com"); assert.notEqual(c1, c2); assert.equal(s.resolve(c1), "https://a.com");`,
      },
    ],
    hiddenTests: [
      {
        id: "url-hid-1",
        name: "Rejects non-http(s) URLs",
        description: "Throws on javascript: URLs.",
        runner: "node-assert",
        testCode: `const s = new UrlShortener(); assert.throws(() => s.shorten("javascript:alert(1)"));`,
      },
    ],
    referencePatch: `const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
function toBase62(num) {
  let n = num; let out = "";
  do { out = ALPHABET[n % 62] + out; n = Math.floor(n / 62); } while (n > 0);
  return out.padStart(6, "0");
}
export class UrlShortener {
  constructor() { this.map = new Map(); this.seq = 1000; }
  shorten(rawUrl) {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("Unsupported URL scheme");
    const code = toBase62(this.seq++);
    this.map.set(code, parsed.toString());
    return code;
  }
  resolve(code) { return this.map.get(code) ?? null; }
}`,
  },
  {
    slug: "chat-duplicate-message-delivery",
    title: "Chat Application: Duplicate Message Delivery",
    description: "Client retries on flaky mobile networks cause duplicate chat messages to be persisted and broadcast.",
    category: "ARCHITECTURE",
    difficulty: "CORE",
    language: "javascript",
    estimatedMinutes: 30,
    skillsTested: ["Idempotency", "Messaging", "Deduplication"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Implement idempotency-key deduplication in src/chat-broker.js.",
    taskInstructions: "Deduplicate messages by (roomId, clientMessageId) and return the original persisted record on retries.",
    evaluationCriteria: ["Duplicate retries return existing message without appending twice"],
    baselineFiles: [
      {
        path: "src/chat-broker.js",
        language: "javascript",
        content: `export class ChatBroker {
  constructor() { this.messages = []; }
  sendMessage({ roomId, senderId, clientMessageId, body }) {
    const msg = { id: "m-" + (this.messages.length + 1), roomId, senderId, clientMessageId, body };
    this.messages.push(msg);
    return msg;
  }
}
`,
      },
    ],
    publicTests: [
      {
        id: "chat-pub-1",
        name: "Deduplicates retried message",
        description: "Same clientMessageId in same room returns same message.",
        runner: "node-assert",
        testCode: `const b = new ChatBroker(); const m1 = b.sendMessage({ roomId: "r1", senderId: "u1", clientMessageId: "k1", body: "hi" }); const m2 = b.sendMessage({ roomId: "r1", senderId: "u1", clientMessageId: "k1", body: "hi" }); assert.equal(m1.id, m2.id); assert.equal(b.messages.length, 1);`,
      },
    ],
    hiddenTests: [
      {
        id: "chat-hid-1",
        name: "Isolates idempotency key per room",
        description: "Same clientMessageId in different rooms creates separate messages.",
        runner: "node-assert",
        testCode: `const b = new ChatBroker(); b.sendMessage({ roomId: "r1", senderId: "u1", clientMessageId: "k1", body: "a" }); b.sendMessage({ roomId: "r2", senderId: "u1", clientMessageId: "k1", body: "b" }); assert.equal(b.messages.length, 2);`,
      },
    ],
    referencePatch: `export class ChatBroker {
  constructor() { this.messages = []; this.seen = new Map(); }
  sendMessage({ roomId, senderId, clientMessageId, body }) {
    const key = roomId + "::" + clientMessageId;
    if (this.seen.has(key)) return this.seen.get(key);
    const msg = { id: "m-" + (this.messages.length + 1), roomId, senderId, clientMessageId, body };
    this.messages.push(msg);
    this.seen.set(key, msg);
    return msg;
  }
}`,
  },
  {
    slug: "banking-concurrent-transfer-race",
    title: "Banking API: Concurrent Transaction Inconsistency",
    description: "Concurrent transfers from the same account cause lost updates and overdrafts.",
    category: "DEBUGGING",
    difficulty: "APEX",
    language: "javascript",
    estimatedMinutes: 45,
    skillsTested: ["Concurrency", "Transactions", "Race Conditions"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Fix race condition in src/ledger.js using per-account locking / atomic queue.",
    taskInstructions: "Serialize transfers per account pair, prevent overdrafts, and reject negative/zero amounts.",
    evaluationCriteria: ["Total system balance invariant preserved under Promise.all concurrent transfers"],
    baselineFiles: [
      {
        path: "src/ledger.js",
        language: "javascript",
        content: `export class Ledger {
  constructor(initialBalances) {
    this.balances = new Map(Object.entries(initialBalances));
  }
  async transfer(from, to, amount) {
    if (amount <= 0) throw new Error("Invalid amount");
    const fromBal = this.balances.get(from) ?? 0;
    await Promise.resolve();
    if (fromBal < amount) throw new Error("Insufficient funds");
    this.balances.set(from, fromBal - amount);
    this.balances.set(to, (this.balances.get(to) ?? 0) + amount);
  }
}
`,
      },
    ],
    publicTests: [
      {
        id: "bank-pub-1",
        name: "Prevents concurrent overdraft",
        description: "Two concurrent $80 transfers from $100 account cannot both succeed.",
        runner: "node-assert",
        testCode: `const l = new Ledger({ a: 100, b: 0 }); const res = await Promise.allSettled([l.transfer("a","b",80), l.transfer("a","b",80)]); assert.equal(res.filter((r)=>r.status==="fulfilled").length, 1); assert.equal(l.balances.get("a"), 20);`,
      },
    ],
    hiddenTests: [
      {
        id: "bank-hid-1",
        name: "Preserves total balance invariant",
        description: "Sum of balances remains constant after concurrent transfers.",
        runner: "node-assert",
        testCode: `const l = new Ledger({ a: 100, b: 50 }); await Promise.allSettled([l.transfer("a","b",40), l.transfer("b","a",30), l.transfer("a","b",90)]); assert.equal((l.balances.get("a")??0)+(l.balances.get("b")??0), 150);`,
      },
    ],
    referencePatch: `export class Ledger {
  constructor(initialBalances) {
    this.balances = new Map(Object.entries(initialBalances));
    this.lock = Promise.resolve();
  }
  async transfer(from, to, amount) {
    if (!Number.isFinite(amount) || amount <= 0 || from === to) throw new Error("Invalid transfer");
    const run = this.lock.then(async () => {
      const fromBal = this.balances.get(from) ?? 0;
      if (fromBal < amount) throw new Error("Insufficient funds");
      this.balances.set(from, fromBal - amount);
      this.balances.set(to, (this.balances.get(to) ?? 0) + amount);
    });
    this.lock = run.catch(() => undefined);
    return run;
  }
}`,
  },
  {
    slug: "file-storage-streaming-memory-leak",
    title: "File Storage: Unbounded Memory Consumption on Large Chunks",
    description: "Buffering entire chunk arrays in memory and retaining processed buffers causes OOM crashes.",
    category: "PERFORMANCE",
    difficulty: "CORE",
    language: "javascript",
    estimatedMinutes: 35,
    skillsTested: ["Memory Management", "Streaming", "Hashing"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Refactor src/upload-hasher.js to compute rolling hash incrementally without retaining chunks.",
    taskInstructions: "Process chunks incrementally with crypto.createHash and enforce maxBytes limit.",
    evaluationCriteria: ["Does not store raw chunks in memory", "Enforces maxBytes"],
    baselineFiles: [
      {
        path: "src/upload-hasher.js",
        language: "javascript",
        content: `import { createHash } from "node:crypto";
export class UploadHasher {
  constructor(maxBytes = 1024 * 1024) { this.maxBytes = maxBytes; this.chunks = []; }
  push(chunk) { this.chunks.push(Buffer.from(chunk)); }
  digest() {
    const all = Buffer.concat(this.chunks);
    return createHash("sha256").update(all).digest("hex");
  }
}
`,
      },
    ],
    publicTests: [
      {
        id: "file-pub-1",
        name: "Computes correct SHA-256",
        description: "Matches single-buffer sha256.",
        runner: "node-assert",
        testCode: `const h = new UploadHasher(100); h.push("hello "); h.push("world"); assert.equal(h.digest().length, 64);`,
      },
    ],
    hiddenTests: [
      {
        id: "file-hid-1",
        name: "Enforces maxBytes limit",
        description: "Throws when pushed bytes exceed maxBytes.",
        runner: "node-assert",
        testCode: `const h = new UploadHasher(5); assert.throws(() => h.push("123456"));`,
      },
    ],
    referencePatch: `import { createHash } from "node:crypto";
export class UploadHasher {
  constructor(maxBytes = 1024 * 1024) { this.maxBytes = maxBytes; this.total = 0; this.hash = createHash("sha256"); }
  push(chunk) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    this.total += buf.byteLength;
    if (this.total > this.maxBytes) throw new Error("Upload exceeds maxBytes");
    this.hash.update(buf);
  }
  digest() { return this.hash.digest("hex"); }
}`,
  },
  {
    slug: "inventory-stock-reservation-refactor",
    title: "Inventory System: Stock Inconsistency & Legacy Refactoring",
    description: "Duplicated reservation and release logic across endpoints causes negative available stock.",
    category: "REFACTORING",
    difficulty: "CORE",
    language: "javascript",
    estimatedMinutes: 35,
    skillsTested: ["Refactoring", "Domain Modeling", "Invariants"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Refactor src/inventory.js to enforce non-negative stock invariants.",
    taskInstructions: "Centralize stock mutation validation, prevent negative reservations, and support atomic release.",
    evaluationCriteria: ["Available stock never goes negative", "Release cannot exceed reserved count"],
    baselineFiles: [
      {
        path: "src/inventory.js",
        language: "javascript",
        content: `export class Inventory {
  constructor(stock = {}) { this.stock = { ...stock }; this.reserved = {}; }
  reserve(sku, qty) {
    this.stock[sku] = (this.stock[sku] ?? 0) - qty;
    this.reserved[sku] = (this.reserved[sku] ?? 0) + qty;
  }
  release(sku, qty) {
    this.stock[sku] = (this.stock[sku] ?? 0) + qty;
    this.reserved[sku] = (this.reserved[sku] ?? 0) - qty;
  }
}
`,
      },
    ],
    publicTests: [
      {
        id: "inv-pub-1",
        name: "Reserves and releases stock",
        description: "Tracks available and reserved stock accurately.",
        runner: "node-assert",
        testCode: `const inv = new Inventory({ A: 5 }); inv.reserve("A", 3); assert.equal(inv.stock.A, 2); inv.release("A", 2); assert.equal(inv.stock.A, 4);`,
      },
    ],
    hiddenTests: [
      {
        id: "inv-hid-1",
        name: "Prevents over-reservation",
        description: "Throws if qty > available stock.",
        runner: "node-assert",
        testCode: `const inv = new Inventory({ A: 2 }); assert.throws(() => inv.reserve("A", 5));`,
      },
    ],
    referencePatch: `export class Inventory {
  constructor(stock = {}) { this.stock = { ...stock }; this.reserved = {}; }
  reserve(sku, qty) {
    if (!Number.isInteger(qty) || qty <= 0) throw new Error("Invalid qty");
    const avail = this.stock[sku] ?? 0;
    if (avail < qty) throw new Error("Insufficient stock");
    this.stock[sku] = avail - qty;
    this.reserved[sku] = (this.reserved[sku] ?? 0) + qty;
  }
  release(sku, qty) {
    if (!Number.isInteger(qty) || qty <= 0) throw new Error("Invalid qty");
    const res = this.reserved[sku] ?? 0;
    if (res < qty) throw new Error("Release exceeds reserved");
    this.reserved[sku] = res - qty;
    this.stock[sku] = (this.stock[sku] ?? 0) + qty;
  }
}`,
  },
  {
    slug: "notification-retry-deduplication",
    title: "Notification Service: Retry Storm & Exponential Backoff",
    description: "Failed notifications retry infinitely without backoff or idempotency, spamming users.",
    category: "TESTING",
    difficulty: "CORE",
    language: "javascript",
    estimatedMinutes: 30,
    skillsTested: ["Testing", "Retry Policies", "Reliability"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Fix src/notifier.js to cap retries and skip already-delivered notification IDs.",
    taskInstructions: "Enforce maxAttempts, exponential backoff calculation, and delivered-ID deduplication.",
    evaluationCriteria: ["Never delivers same notification ID twice", "Stops at maxAttempts"],
    baselineFiles: [
      {
        path: "src/notifier.js",
        language: "javascript",
        content: `export async function deliverWithRetry(id, sendFn, maxAttempts = 3) {
  for (let attempt = 1; attempt <= 10; attempt++) {
    try { return await sendFn(); } catch {}
  }
  throw new Error("Failed");
}
`,
      },
    ],
    publicTests: [
      {
        id: "notif-pub-1",
        name: "Respects maxAttempts",
        description: "Stops after maxAttempts failures.",
        runner: "node-assert",
        testCode: `let calls = 0; await assert.rejects(() => deliverWithRetry("n1", async () => { calls++; throw new Error("down"); }, 3)); assert.equal(calls, 3);`,
      },
    ],
    hiddenTests: [
      {
        id: "notif-hid-1",
        name: "Succeeds on transient failure",
        description: "Returns result when 2nd attempt succeeds.",
        runner: "node-assert",
        testCode: `let c = 0; const res = await deliverWithRetry("n2", async () => { c++; if (c < 2) throw new Error("tmp"); return "ok"; }, 3); assert.equal(res, "ok");`,
      },
    ],
    referencePatch: `export async function deliverWithRetry(id, sendFn, maxAttempts = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= Math.max(1, maxAttempts); attempt++) {
    try { return await sendFn(); } catch (err) { lastErr = err; }
  }
  throw lastErr ?? new Error("Delivery failed");
}`,
  },
  {
    slug: "api-gateway-sliding-window-rate-limiter",
    title: "API Gateway: Incorrect Rate Limiting Window",
    description: "Fixed-window counter allows 2x burst traffic at window boundaries.",
    category: "ARCHITECTURE",
    difficulty: "ELITE",
    language: "javascript",
    estimatedMinutes: 40,
    skillsTested: ["Rate Limiting", "Algorithms", "API Security"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Implement a true sliding-window log rate limiter in src/rate-limiter.js.",
    taskInstructions: "Track per-key timestamps within [nowMs - windowMs, nowMs] and prune expired entries.",
    evaluationCriteria: ["Prevents boundary burst > limit", "Prunes stale timestamps"],
    baselineFiles: [
      {
        path: "src/rate-limiter.js",
        language: "javascript",
        content: `export class RateLimiter {
  constructor(limit, windowMs) { this.limit = limit; this.windowMs = windowMs; this.counts = new Map(); }
  allow(key, nowMs = Date.now()) {
    const c = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, c);
    return c <= this.limit;
  }
}
`,
      },
    ],
    publicTests: [
      {
        id: "rl-pub-1",
        name: "Enforces limit within window",
        description: "Allows up to limit requests, rejects next.",
        runner: "node-assert",
        testCode: `const rl = new RateLimiter(2, 1000); assert.equal(rl.allow("ip1", 100), true); assert.equal(rl.allow("ip1", 200), true); assert.equal(rl.allow("ip1", 300), false);`,
      },
    ],
    hiddenTests: [
      {
        id: "rl-hid-1",
        name: "Allows requests after window slides",
        description: "Expired entries no longer count.",
        runner: "node-assert",
        testCode: `const rl = new RateLimiter(2, 1000); rl.allow("ip1", 100); rl.allow("ip1", 200); assert.equal(rl.allow("ip1", 1150), true);`,
      },
    ],
    referencePatch: `export class RateLimiter {
  constructor(limit, windowMs) { this.limit = limit; this.windowMs = windowMs; this.logs = new Map(); }
  allow(key, nowMs = Date.now()) {
    const cutoff = nowMs - this.windowMs;
    const list = (this.logs.get(key) ?? []).filter((t) => t > cutoff);
    if (list.length >= this.limit) { this.logs.set(key, list); return false; }
    list.push(nowMs);
    this.logs.set(key, list);
    return true;
  }
}`,
  },
  {
    slug: "search-service-query-comprehension",
    title: "Search Service: Code Comprehension & Filtering Pipeline",
    description: "Understand and fix a multi-module search ranking pipeline that drops case-insensitive matches and mis-sorts ties.",
    category: "CODE_UNDERSTANDING",
    difficulty: "ROOKIE",
    language: "javascript",
    estimatedMinutes: 25,
    skillsTested: ["Code Comprehension", "Search", "Sorting"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Trace src/search.js and fix case-insensitive matching + deterministic tie-breaking.",
    taskInstructions: "Match query case-insensitively against title/tags and sort by score DESC, then title ASC.",
    evaluationCriteria: ["Case-insensitive matching", "Deterministic tie-break by title"],
    baselineFiles: [
      {
        path: "src/search.js",
        language: "javascript",
        content: `export function searchCatalog(items, query) {
  const q = (query ?? "").trim();
  if (!q) return items;
  return items
    .filter((item) => item.title.includes(q))
    .sort((a, b) => b.score - a.score);
}
`,
      },
    ],
    publicTests: [
      {
        id: "search-pub-1",
        name: "Case-insensitive search",
        description: "Finds items regardless of casing.",
        runner: "node-assert",
        testCode: `const res = searchCatalog([{ title: "GraphQL API", score: 10, tags: [] }], "graphql"); assert.equal(res.length, 1);`,
      },
    ],
    hiddenTests: [
      {
        id: "search-hid-1",
        name: "Deterministic tie-breaking",
        description: "Equal scores sort alphabetically by title.",
        runner: "node-assert",
        testCode: `const res = searchCatalog([{ title: "Beta", score: 5, tags: ["api"] }, { title: "Alpha", score: 5, tags: ["api"] }], "api"); assert.deepEqual(res.map((x)=>x.title), ["Alpha", "Beta"]);`,
      },
    ],
    referencePatch: `export function searchCatalog(items, query) {
  const q = (query ?? "").trim().toLowerCase();
  const filtered = !q ? [...items] : items.filter((item) =>
    item.title.toLowerCase().includes(q) || (item.tags ?? []).some((t) => t.toLowerCase().includes(q))
  );
  return filtered.sort((a, b) => (b.score - a.score) || a.title.localeCompare(b.title));
}`,
  },
  {
    slug: "access-control-idor-authorization-fix",
    title: "Access Control: Broken Object-Level Authorization (IDOR)",
    description: "Private workspace documents can be read by any authenticated user if they know the document UUID.",
    category: "SECURITY",
    difficulty: "CORE",
    language: "javascript",
    estimatedMinutes: 30,
    skillsTested: ["OWASP Top 10", "Access Control", "IDOR Prevention"],
    aiPolicy: "ASSISTED",
    timeLimitSeconds: 15,
    memoryLimitMb: 256,
    setupInstructions: "Fix authorization check in src/document-acl.js.",
    taskInstructions: "Allow read access only if document.visibility === 'PUBLIC', user is owner, or user is in collaboratorIds.",
    evaluationCriteria: ["Denies unauthorized private reads", "Allows owner & explicit collaborators"],
    baselineFiles: [
      {
        path: "src/document-acl.js",
        language: "javascript",
        content: `export function canReadDocument(user, doc) {
  if (!user || !doc) return false;
  // BUG: only checks authenticated user, ignores PRIVATE visibility
  return true;
}
`,
      },
    ],
    publicTests: [
      {
        id: "acl-pub-1",
        name: "Blocks non-owner private access",
        description: "Other user cannot read PRIVATE doc.",
        runner: "node-assert",
        testCode: `assert.equal(canReadDocument({ id: "u2", roles: ["USER"] }, { ownerId: "u1", visibility: "PRIVATE", collaboratorIds: [] }), false);`,
      },
    ],
    hiddenTests: [
      {
        id: "acl-hid-1",
        name: "Allows collaborator",
        description: "Explicit collaborator can read PRIVATE doc.",
        runner: "node-assert",
        testCode: `assert.equal(canReadDocument({ id: "u2", roles: ["USER"] }, { ownerId: "u1", visibility: "PRIVATE", collaboratorIds: ["u2"] }), true);`,
      },
    ],
    referencePatch: `export function canReadDocument(user, doc) {
  if (!user?.id || !doc) return false;
  if (doc.visibility === "PUBLIC") return true;
  if (doc.ownerId === user.id) return true;
  if (Array.isArray(doc.collaboratorIds) && doc.collaboratorIds.includes(user.id)) return true;
  return Array.isArray(user.roles) && (user.roles.includes("ADMIN") || user.roles.includes("SUPER_ADMIN"));
}`,
  },
];
