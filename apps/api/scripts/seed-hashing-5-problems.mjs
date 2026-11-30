/**
 * seed-hashing-5-problems.mjs
 * Creates and seeds 5 original Hashing problems under the Arrays & Hashing topic,
 * complete with humanized problem statements, Mermaid visual diagrams,
 * time/space complexity, test cases, hints, editorials, and Python solutions.
 */

import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { getPrismaClient } from "@algoarenaai/database";

dotenv.config({ path: resolve(process.cwd(), ".env"), override: false });
dotenv.config({ path: resolve(process.cwd(), "../../.env"), override: false });

const prisma = getPrismaClient();

const HASHING_PROBLEMS = [
  {
    slug: "hash-01-first-unique-telemetry-ping",
    title: "First Unique Telemetry Ping",
    difficulty: "ROOKIE",
    timeComplexity: "O(N)",
    spaceComplexity: "O(N)",
    statement: `### Problem Scenario
An IoT telemetry gateway records incoming sensor event IDs in exact arrival order inside an integer array \`events\`. Most sensors emit periodic heartbeats multiple times during a burst, while a malfunctioning sensor often emits a single one-off alert ID before going offline.

To help the on-call engineer isolate the earliest anomalous sensor, you need to find the **0-based index** of the first event ID in \`events\` that appears **exactly once** across the entire log. If every event ID appears at least twice (or the log is empty), return \`-1\`.

### Task & Requirements
- **Primary Objective:** Return the smallest index \`i\` such that \`freq[events[i]] == 1\`, or \`-1\` if no unique event exists.
- **Target Complexity:** \`O(N)\` time and \`O(N)\` space.

### Visual Diagram
\`\`\`mermaid
flowchart LR
  A["Pass 1: Scan events[]"] --> B["Build Hash Map: id -> count"]
  B --> C["Pass 2: Scan events[] left to right"]
  C --> D{"count[id] == 1?"}
  D -->|Yes| E["Return current index i"]
  D -->|No| C
  C -->|End reached| F["Return -1"]
\`\`\`

### Walkthrough & Intuition
A brute-force nested loop checks every element against all others in \`O(N^2)\` time. Instead, two linear passes with a hash map solve this in \`O(N)\` time:
1. First pass: count occurrences of every event ID in a dictionary \`counts\`.
2. Second pass: iterate from \`i = 0\` to \`N - 1\` and return the first \`i\` where \`counts[events[i]] == 1\`.

### Constraints Summary
- \`0 <= len(events) <= 100,000\`
- \`-10^9 <= events[i] <= 10^9\``,
    inputFormat: "An integer array events representing sensor event IDs in arrival order.",
    outputFormat: "Single integer: 0-based index of the first unique event ID, or -1.",
    constraints: [
      { label: "Array Length", description: "0 <= N <= 100,000" },
      { label: "Target Complexity", description: "O(N) time / O(N) space using a frequency hash map" },
    ],
    example: {
      input: "events = [4, 9, 4, 7, 9, 2]",
      output: "3",
      explanation: "4 and 9 appear twice; 7 at index 3 is the first event ID with count 1.",
    },
    testCases: [
      { input: "[4, 9, 4, 7, 9, 2]", expectedOutput: "3", visibility: "SAMPLE" },
      { input: "[10, 20, 10, 20]", expectedOutput: "-1", visibility: "HIDDEN" },
    ],
    hints: [
      "Count how many times each event ID appears before deciding which index to return.",
      "Store frequencies in a hash map in O(N) time, then scan from index 0 to find the first count == 1.",
    ],
    editorial: `### Approach (Two-Pass Frequency Hash Map)\n\nCount frequencies of each ID in a \`dict\` / \`Counter\`, then scan from left to right and return the first index with frequency \`1\`.\n\n- **Time Complexity:** \`O(N)\`\n- **Space Complexity:** \`O(N)\``,
    pythonCode: `def first_unique_ping(events: list[int]) -> int:
    counts: dict[int, int] = {}
    for event_id in events:
        counts[event_id] = counts.get(event_id, 0) + 1

    for idx, event_id in enumerate(events):
        if counts[event_id] == 1:
            return idx
    return -1
`,
  },
  {
    slug: "hash-02-anagram-bucket-router",
    title: "Anagram Bucket Router",
    difficulty: "CORE",
    timeComplexity: "O(N * K)",
    spaceComplexity: "O(N * K)",
    statement: `### Problem Scenario
A microservice API gateway normalizes incoming lowercase route tokens before caching responses. Two route tokens belong to the **same canonical bucket** if one can be rearranged into the other (i.e., they are anagrams).

Given an array of lowercase strings \`tokens\`, group all anagrams together. To keep responses deterministic across workers, sort each bucket lexicographically and sort the list of buckets by each bucket's first token.

### Task & Requirements
- **Primary Objective:** Partition \`tokens\` into anagram groups using an \`O(K)\` character-frequency signature per token.
- **Target Complexity:** \`O(N * K)\` time (where \`N\` is number of tokens and \`K\` is max token length) and \`O(N * K)\` space.

### Visual Diagram
\`\`\`mermaid
flowchart LR
  IN["Token: 'eat'"] --> CNT["26-letter frequency tuple"]
  CNT --> MAP["Hash Map: sig -> bucket[]"]
  IN2["Token: 'tea'"] --> CNT
  MAP --> OUT["Sorted Anagram Buckets"]
\`\`\`

### Walkthrough & Intuition
Sorting every token takes \`O(K log K)\` per string. Since tokens only contain lowercase English letters \`a-z\`, we can build a 26-slot integer count tuple in \`O(K)\` time and use that tuple as the hash map key.

### Constraints Summary
- \`1 <= len(tokens) <= 50,000\`
- \`0 <= len(tokens[i]) <= 100\``,
    inputFormat: "An array of lowercase alphabetic strings tokens.",
    outputFormat: "List of sorted string buckets, sorted by each bucket's first element.",
    constraints: [
      { label: "Token Count & Length", description: "1 <= N <= 50,000; 0 <= K <= 100" },
      { label: "Target Complexity", description: "O(N * K) time / O(N * K) space" },
    ],
    example: {
      input: 'tokens = ["eat", "tea", "tan", "ate", "nat", "bat"]',
      output: '[["ate", "eat", "tea"], ["bat"], ["nat", "tan"]]',
      explanation: "Tokens sharing the same 26-letter counts land in the same bucket.",
    },
    testCases: [
      { input: '["eat", "tea", "tan", "ate", "nat", "bat"]', expectedOutput: '[["ate", "eat", "tea"], ["bat"], ["nat", "tan"]]', visibility: "SAMPLE" },
      { input: '[""]', expectedOutput: '[[""]]', visibility: "HIDDEN" },
    ],
    hints: [
      "Two strings are anagrams if and only if their 26-letter frequency vectors are identical.",
      "Use tuple(counts) of length 26 as the key in a hash map so hashing each string is O(K).",
    ],
    editorial: `### Approach (26-Slot Character Frequency Hashing)\n\nConvert each token into a 26-element count tuple in \`O(K)\` time and append it to \`buckets[key]\`.\n\n- **Time Complexity:** \`O(N * K)\` for grouping\n- **Space Complexity:** \`O(N * K)\``,
    pythonCode: `from collections import defaultdict

def group_anagram_routes(tokens: list[str]) -> list[list[str]]:
    buckets: dict[tuple[int, ...], list[str]] = defaultdict(list)
    for token in tokens:
        freq = [0] * 26
        for ch in token:
            freq[ord(ch) - ord("a")] += 1
        buckets[tuple(freq)].append(token)

    result = [sorted(group) for group in buckets.values()]
    result.sort(key=lambda g: g[0])
    return result
`,
  },
  {
    slug: "hash-03-zero-balance-audit-window",
    title: "Zero-Balance Audit Window",
    difficulty: "ELITE",
    timeComplexity: "O(N)",
    spaceComplexity: "O(N)",
    statement: `### Problem Scenario
A financial reconciliation engine processes a chronological ledger \`deltas\` where positive entries represent credits and negative entries represent debits. Auditors want to find the **longest contiguous stretch** of transactions whose net balance change is **zero**.

If no non-empty contiguous subarray sums to \`0\`, return \`0\`.

### Task & Requirements
- **Primary Objective:** Return the maximum length \`j - i\` over all pairs \`(i, j)\` where \`sum(deltas[i..j-1]) == 0\`.
- **Target Complexity:** \`O(N)\` time and \`O(N)\` space.

### Visual Diagram
\`\`\`mermaid
flowchart LR
  S["Running Prefix Sum P"] --> CHK{"P seen earlier in Map?"}
  CHK -->|Yes| UPD["best = max(best, idx - firstSeen[P])"]
  CHK -->|No| INS["firstSeen[P] = idx"]
\`\`\`

### Walkthrough & Intuition
Let \`P[k]\` be the prefix sum of the first \`k\` elements, initialized with \`firstSeen[0] = -1\`. Whenever the same prefix sum \`P\` reappears at index \`idx\`, the subarray strictly between \`firstSeen[P] + 1\` and \`idx\` has sum \`0\`. Storing only the **earliest** index for each prefix sum guarantees the longest span.

### Constraints Summary
- \`1 <= len(deltas) <= 100,000\`
- \`-10^6 <= deltas[i] <= 10^6\``,
    inputFormat: "An integer array deltas of signed transaction amounts.",
    outputFormat: "Integer length of the longest zero-sum contiguous subarray.",
    constraints: [
      { label: "Ledger Size", description: "1 <= N <= 100,000; 64-bit safe prefix sums" },
      { label: "Target Complexity", description: "O(N) time / O(N) space" },
    ],
    example: {
      input: "deltas = [15, -2, 2, -8, 1, 7, 10, 23]",
      output: "5",
      explanation: "The subarray [-2, 2, -8, 1, 7] has length 5 and sums to 0.",
    },
    testCases: [
      { input: "[15, -2, 2, -8, 1, 7, 10, 23]", expectedOutput: "5", visibility: "SAMPLE" },
      { input: "[1, 2, 3]", expectedOutput: "0", visibility: "HIDDEN" },
    ],
    hints: [
      "If prefix_sum[j] == prefix_sum[i], what is the sum of elements between i+1 and j?",
      "Seed a hash map with {0: -1} and only record the first occurrence of each prefix sum.",
    ],
    editorial: `### Approach (Prefix Sum + Earliest Index Hash Map)\n\nMaintain a running sum \`prefix\`. Initialize \`first_seen = {0: -1}\`. If \`prefix\` is already in \`first_seen\`, update \`best = max(best, i - first_seen[prefix])\`; otherwise store \`first_seen[prefix] = i\`.\n\n- **Time Complexity:** \`O(N)\`\n- **Space Complexity:** \`O(N)\``,
    pythonCode: `def longest_zero_balance_window(deltas: list[int]) -> int:
    first_seen: dict[int, int] = {0: -1}
    prefix = 0
    best = 0

    for idx, val in enumerate(deltas):
        prefix += val
        if prefix in first_seen:
            best = max(best, idx - first_seen[prefix])
        else:
            first_seen[prefix] = idx

    return best
`,
  },
  {
    slug: "hash-04-consecutive-streak-detector",
    title: "Consecutive Streak Detector",
    difficulty: "APEX",
    timeComplexity: "O(N)",
    spaceComplexity: "O(N)",
    statement: `### Problem Scenario
A distributed storage cluster receives unordered integer block IDs \`blocks\` during a recovery scan. To estimate contiguous disk allocation, you must compute the length of the **longest run of consecutive integer IDs** (for example, \`[101, 102, 103, 104]\` has length \`4\`), even though the IDs appear in arbitrary order and may contain duplicates.

Sorting takes \`O(N log N)\` time — your solution must run in strict **linear \`O(N)\` time**.

### Task & Requirements
- **Primary Objective:** Find the maximum consecutive integer sequence length in \`blocks\`.
- **Target Complexity:** \`O(N)\` time and \`O(N)\` space.

### Visual Diagram
\`\`\`mermaid
flowchart LR
  SET["Insert all blocks into Hash Set"] --> CHK{"x - 1 in Set?"}
  CHK -->|Yes| SKIP["Skip x (not sequence start)"]
  CHK -->|No| WALK["Expand x+1, x+2, ... while in Set"]
  WALK --> BEST["Update max streak length"]
\`\`\`

### Walkthrough & Intuition
Put all values into a hash set \`seen\`. Only start counting upward from \`x\` when \`x - 1\` is **not** in \`seen\`. Because each element is visited at most once during an expansion, the total work across all expansions is strictly \`O(N)\`.

### Constraints Summary
- \`0 <= len(blocks) <= 100,000\`
- \`-10^9 <= blocks[i] <= 10^9\``,
    inputFormat: "An unsorted integer array blocks.",
    outputFormat: "Integer length of the longest consecutive integer sequence.",
    constraints: [
      { label: "Block Count", description: "0 <= N <= 100,000; duplicates allowed" },
      { label: "Target Complexity", description: "O(N) time / O(N) space" },
    ],
    example: {
      input: "blocks = [100, 4, 200, 1, 3, 2]",
      output: "4",
      explanation: "The longest consecutive run is [1, 2, 3, 4], of length 4.",
    },
    testCases: [
      { input: "[100, 4, 200, 1, 3, 2]", expectedOutput: "4", visibility: "SAMPLE" },
      { input: "[]", expectedOutput: "0", visibility: "HIDDEN" },
    ],
    hints: [
      "Insert all elements into a hash set for O(1) membership queries.",
      "Only start expanding upward from x if (x - 1) is NOT in the set — that guarantees O(N) total work.",
    ],
    editorial: `### Approach (Hash Set Sequence-Start Expansion)\n\nStore unique numbers in a \`set\`. Iterate over \`num\` in \`seen\`; if \`num - 1 not in seen\`, walk \`cur = num + 1\` while \`cur in seen\` and track the longest streak.\n\n- **Time Complexity:** \`O(N)\`\n- **Space Complexity:** \`O(N)\``,
    pythonCode: `def longest_consecutive_streak(blocks: list[int]) -> int:
    seen = set(blocks)
    best = 0

    for num in seen:
        if num - 1 not in seen:
            cur = num + 1
            while cur in seen:
                cur += 1
            best = max(best, cur - num)

    return best
`,
  },
  {
    slug: "hash-05-subarray-divisible-ledger",
    title: "Subarray Divisible Ledger",
    difficulty: "QUANTUM",
    timeComplexity: "O(N)",
    spaceComplexity: "O(min(N, K))",
    statement: `### Problem Scenario
A batch settlement system groups consecutive daily fee adjustments \`fees\` (which may be positive, zero, or negative) into clearing batches. A contiguous batch \`fees[i..j]\` is **valid for settlement** if its total sum is evenly divisible by a positive clearing unit \`k\`.

Compute the **total number of non-empty contiguous subarrays** whose sum is divisible by \`k\`.

### Task & Requirements
- **Primary Objective:** Count all pairs \`0 <= i <= j < len(fees)\` such that \`sum(fees[i..j]) % k == 0\`.
- **Target Complexity:** \`O(N)\` time and \`O(min(N, k))\` space.

### Visual Diagram
\`\`\`mermaid
flowchart LR
  P["Prefix Sum += fee"] --> REM["rem = ((P % k) + k) % k"]
  REM --> ADD["ans += remFreq[rem]"]
  ADD --> INC["remFreq[rem] += 1"]
\`\`\`

### Walkthrough & Intuition
Two prefix sums \`P[j]\` and \`P[i]\` yield a subarray divisible by \`k\` if and only if \`P[j] % k == P[i] % k\`. Maintain a hash map \`rem_freq\` initialized with \`{0: 1}\`, normalize negative remainders using \`((prefix % k) + k) % k\`, add \`rem_freq[rem]\` to the answer, and increment \`rem_freq[rem]\`.

### Constraints Summary
- \`1 <= len(fees) <= 100,000\`
- \`1 <= k <= 10,000\``,
    inputFormat: "An integer array fees and a positive integer k.",
    outputFormat: "Integer count of contiguous subarrays whose sum is divisible by k.",
    constraints: [
      { label: "Array & Divisor", description: "1 <= N <= 100,000; 1 <= k <= 10,000" },
      { label: "Target Complexity", description: "O(N) time / O(min(N, k)) space" },
    ],
    example: {
      input: "fees = [4, 5, 0, -2, -3, 1], k = 5",
      output: "7",
      explanation: "7 contiguous subarrays have a sum divisible by 5.",
    },
    testCases: [
      { input: "[4, 5, 0, -2, -3, 1], k = 5", expectedOutput: "7", visibility: "SAMPLE" },
      { input: "[5], k = 9", expectedOutput: "0", visibility: "HIDDEN" },
    ],
    hints: [
      "Subarray sum(i..j) is divisible by k iff prefix[j+1] and prefix[i] have the same remainder modulo k.",
      "Initialize remainder_counts = {0: 1} and normalize negative remainders into [0, k - 1].",
    ],
    editorial: `### Approach (Prefix Remainder Frequency Map)\n\nTrack running prefix sum modulo \`k\`. Normalize \`rem = ((prefix % k) + k) % k\`. Every previous prefix with the same remainder \`rem\` forms a valid subarray ending at the current index.\n\n- **Time Complexity:** \`O(N)\`\n- **Space Complexity:** \`O(min(N, k))\``,
    pythonCode: `def count_divisible_subarrays(fees: list[int], k: int) -> int:
    rem_counts: dict[int, int] = {0: 1}
    prefix = 0
    total = 0

    for fee in fees:
        prefix += fee
        rem = ((prefix % k) + k) % k
        total += rem_counts.get(rem, 0)
        rem_counts[rem] = rem_counts.get(rem, 0) + 1

    return total
`,
  },
];

async function main() {
  const author = await prisma.user.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true },
  });
  if (!author) throw new Error("No user found in database.");

  const topic =
    (await prisma.topic.findFirst({ where: { name: "Hashing" } })) ??
    (await prisma.topic.upsert({
      where: { slug: "hashing" },
      update: {},
      create: {
        id: randomUUID(),
        slug: "hashing",
        name: "Hashing",
        description: "Hashing problems and algorithmic patterns",
      },
    }));

  const now = new Date();
  let created = 0;
  let updated = 0;

  for (const item of HASHING_PROBLEMS) {
    const existing = await prisma.problem.findUnique({
      where: { slug: item.slug },
      select: { id: true, publishedVersionId: true },
    });

    if (existing?.publishedVersionId) {
      await prisma.problemVersion.update({
        where: { id: existing.publishedVersionId },
        data: {
          title: item.title,
          difficulty: item.difficulty,
          statement: item.statement,
          inputFormat: item.inputFormat,
          outputFormat: item.outputFormat,
        },
      });
      await prisma.problemVersionTopic.deleteMany({
        where: { problemVersionId: existing.publishedVersionId },
      });
      await prisma.problemVersionTopic.create({
        data: {
          problemVersionId: existing.publishedVersionId,
          topicId: topic.id,
        },
      });
      updated++;
      continue;
    }

    const problemId = existing ? existing.id : randomUUID();
    if (!existing) {
      await prisma.problem.create({
        data: {
          id: problemId,
          slug: item.slug,
          authorId: author.id,
          visibility: "PUBLIC",
          status: "PUBLISHED",
          reviewStatus: "APPROVED",
          publishedAt: now,
        },
      });
    }

    const versionId = randomUUID();
    await prisma.problemVersion.create({
      data: {
        id: versionId,
        problemId,
        versionNumber: 1,
        title: item.title,
        statement: item.statement,
        inputFormat: item.inputFormat,
        outputFormat: item.outputFormat,
        difficulty: item.difficulty,
        timeLimitMs: 2000,
        memoryLimitMb: 256,
      },
    });

    await Promise.all([
      prisma.problemConstraint.createMany({
        data: item.constraints.map((c, idx) => ({
          id: randomUUID(),
          problemVersionId: versionId,
          label: c.label,
          description: c.description,
          sortOrder: idx,
        })),
      }),
      prisma.problemExample.create({
        data: {
          id: randomUUID(),
          problemVersionId: versionId,
          input: item.example.input,
          output: item.example.output,
          explanation: item.example.explanation,
          sortOrder: 0,
        },
      }),
      prisma.problemTestCase.createMany({
        data: item.testCases.map((tc, idx) => ({
          id: randomUUID(),
          problemVersionId: versionId,
          input: tc.input,
          expectedOutput: tc.expectedOutput,
          visibility: tc.visibility,
          sortOrder: idx,
        })),
      }),
      prisma.problemHint.createMany({
        data: item.hints.map((h, idx) => ({
          id: randomUUID(),
          problemVersionId: versionId,
          content: h,
          sortOrder: idx,
        })),
      }),
      prisma.problemEditorial.create({
        data: {
          id: randomUUID(),
          problemVersionId: versionId,
          content: item.editorial,
          timeComplexity: item.timeComplexity,
          spaceComplexity: item.spaceComplexity,
        },
      }),
      prisma.problemReferenceSolution.create({
        data: {
          id: randomUUID(),
          problemVersionId: versionId,
          language: "PYTHON",
          sourceCode: item.pythonCode,
          timeComplexity: item.timeComplexity,
          spaceComplexity: item.spaceComplexity,
        },
      }),
      prisma.problemVersionTopic.create({
        data: {
          problemVersionId: versionId,
          topicId: topic.id,
        },
      }),
    ]);

    await prisma.problem.update({
      where: { id: problemId },
      data: { publishedVersionId: versionId },
    });

    created++;
    console.log(`Seeded: ${item.slug} (${item.title}) [${item.difficulty}]`);
  }

  const totalPublished = await prisma.problem.count({ where: { status: "PUBLISHED" } });
  console.log(`\nDone! Created: ${created}, Updated: ${updated}, Total PUBLISHED: ${totalPublished}`);
}

main()
  .catch((err) => {
    console.error("Failed:", err?.message ?? err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
