import dotenv from "dotenv";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { getPrismaClient } from "@algoarenaai/database";

dotenv.config({ path: resolve(process.cwd(), ".env"), override: false });
dotenv.config({ path: resolve(process.cwd(), "../../.env"), override: false });

const prisma = getPrismaClient();

const DIAGRAMS_FOR_EXISTING = {
  "r-03-animal-shelter-extremes": `Weights (g): [ 4200 ]  [ 1850 ]  [ 6100 ]  [ 3400 ]\nTrack Min:     4200  ->  1850  ->  1850  ->  1850  (lightest)\nTrack Max:     4200  ->  4200  ->  6100  ->  6100  (heaviest)\nSpread   :     max - min = 6100 - 1850 = 4250`,
  "r-04-vending-machine-change": `Amount = 28 -> pick largest coin <= remaining:\n  [10] -> rem 18\n  [10] -> rem  8\n  [ 5] -> rem  3\n  [ 2] -> rem  1\n  [ 1] -> rem  0   (Total = 5 coins)`,
  "r-05-library-late-fee": `Late days = D\n  if D <= 0:  fee = 0\n  if D == 1:  fee = 5\n  if D > 1 :  fee = 5 + (D - 1) * 7\nExample (D = 4): [Day 1: 5] + [Days 2..4: 3 * 7 = 21] = 26`,
  "r-07-roll-call-frequency": `Rolls: [104, 102, 104, 101, 102]\nFreq Map:  101 -> 1\n           102 -> 2  <-- tie at count=2, pick smallest ID (102)\n           104 -> 2`,
  "r-14-machine-part-search": `Parts: [ 45, 19, 82, 19, 60 ]   Target = 19\nIndex:    0   1   2   3   4\n              ^ first match -> return 1 (or 0-based/1-based per spec)`,
  "r-15-word-length-sum": `Sentence: "belt   motor  sensor"\nTokens  : [belt:4]  [motor:5]  [sensor:6]\nTotal   : 4 + 5 + 6 = 15 characters`,
  "r-17-recursive-power": `pow(x, 10) = pow(x, 5)^2\n             |-- pow(x, 5) = x * pow(x, 2)^2\n                                 |-- pow(x, 2) = x^2\nOnly O(log N) squaring steps instead of N multiplications.`,
  "r-18-sorted-shelf-check": `Shelf: [ 12, 15, 15, 19, 24 ]\nPairs:  12<=15  15<=15  15<=19  19<=24  -> ALL non-decreasing -> YES\nIf any a[i] > a[i+1] -> stop immediately -> NO`,
  "c-03-anagram-playlist": `"listen" --sort--> "eilnst" --+\n"silent" --sort--> "eilnst" --+--> Group ["listen", "silent"]\n"enlist" --sort--> "eilnst" --+`,
  "c-17-range-sum-query": `Arr   :  [  3,   1,   4,   2,   5 ]\nPrefix:  [  0,   3,   4,   8,  10,  15 ]\nQuery [1..3] = Prefix[4] - Prefix[1] = 10 - 3 = 7`,
  "c-18-longest-common-prefix": `  "flight"    col 0: 'f' == 'f' == 'f' (match)\n  "flower"    col 1: 'l' == 'l' == 'l' (match)\n  "flow"      col 2: 'i' != 'o'        (stop -> "fl")`,
  "c-19-meeting-room-allocation": `Intervals sorted by start: [0,30], [5,10], [15,20]\nMin-Heap of end times:\n  [0,30]  -> heap: [30]       (1 room)\n  [5,10]  -> 5 < 30 -> [10,30](2 rooms)\n  [15,20] -> 15 >= 10 -> reuse! heap: [20,30] (2 rooms max)`,
  "c-20-set-bits-in-machine-code": `n = 13 (1101_2)\n  1101 & 1100 = 1100  (count = 1)\n  1100 & 1011 = 1000  (count = 2)\n  1000 & 0111 = 0000  (count = 3 -> done)`,
  "e-04-rotate-machine-array": `Rotate [1, 2, 3, 4, 5] right by k = 2:\n  1. Reverse all   : [5, 4, 3, 2, 1]\n  2. Reverse 0..k-1: [4, 5 | 3, 2, 1]\n  3. Reverse k..n-1: [4, 5 | 1, 2, 3]`,
  "e-05-product-except-self-factory": `Nums  : [  2,   3,   4,   5 ]\nLeft  : [  1,   2,   6,  24 ]   (product of elements to the left)\nRight : [ 60,  20,   5,   1 ]   (product of elements to the right)\nOutput: [ 60,  40,  30,  24 ]   (Left[i] * Right[i])`,
  "e-09-islands-of-machines-ii": `Activate (1,1): new component -> count = 1\nActivate (1,2): neighbor (1,1) active -> union! count = 1\nActivate (0,0): no active neighbors -> count = 2`,
  "a-12-longest-consecutive-sequence": `Set = {100, 4, 200, 1, 3, 2}\n  Check 100: 99 not in Set -> expand: [100] (len 1)\n  Check 4  : 3 in Set -> skip (not a sequence start)\n  Check 1  : 0 not in Set -> expand: 1->2->3->4 (len 4)`,
  "a-14-lfu-cache": `KeyMap: key -> (val, freq, node)\nFreqMap:\n  freq=1: [k3] <-> [k4]  (LRU order at head/tail)\n  freq=2: [k1]\n  minFreq = 1  --> evict tail of FreqMap[minFreq] when full`,
  "q-06-log-substring-search": `Text   : a b a b a b c a\nPattern: a b a b c\nLPS    : 0 0 1 2 0   (on mismatch at j=4, jump j = LPS[3] = 2 without moving i back)`,
  "q-07-palindromic-route": `String : # a # b # a # b # a #\nCenter :         ^       (radius P[i] mirrored across R)`,
  "q-09-range-distinct-animals": `Queries sorted by (L / B, R):\n  Block 0: [L1..R1] ---> slide L & R incrementally\n  freq[x]: 0 -> 1 (distinct++) | 1 -> 0 (distinct--)`,
  "q-12-rabbit-population": `[ F(n+1) ]   [ 1  1 ]^n   [ F(1) ]\n[  F(n)  ] = [ 1  0 ]   * [ F(0) ]   (computed in O(log N) via matrix power)`,
  "q-13-nim-depot": `Piles: [ 3, 4, 5 ]\nXOR  : 011 ^ 100 ^ 101 = 010 (2 != 0)\nFirst player can force XOR -> 0 on their move -> First Player Wins`,
  "q-14-city-skyline": `Buildings: [2,9,10], [3,7,15], [5,12,12]\n    15 +---+         Sweep X events:\n    12 |   | +-----+   x=2:+10 -> max=10 (key point)\n    10 +---+ |     |   x=3:+15 -> max=15 (key point)\n     0 +-----+-----+   x=7:-15 -> max=12 (key point)\n       2 3 5 7 9  12   x=12:-12-> max=0  (key point)`,
  "m-07-distinct-route-signatures": `String "abab" -> Suffix Automaton states:\n  (root) --a--> s1 --b--> s2 --a--> s3 --b--> s4\n  Distinct substrings = sum(len[v] - len[link[v]]) = 7`,
  "m-08-multi-pattern-alert-engine": `Trie + Failure Links:\n  (root) --h--> (h) --e--> (he*)\n    ^           |\n    +---fail----+--s--> (sh*) --e--> (she*)`,
  "m-09-ttl-cache-with-expiry-sweep": `Put(k, v, ttl): store expiresAt = now + ttl in map + MinHeap(expiresAt, k)\nSweep / Get   : pop heap while top.expiresAt <= now; lazy-delete stale entries`,
  "m-10-depot-parcel-game": `Piles: [ 5, 3, 7, 10 ]\ndp[l][r] = max score advantage current player gets from [l..r]:\n  pick left : val[l] - dp[l+1][r]\n  pick right: val[r] - dp[l][r-1]`,
};

function insertDiagramBeforeWalkthrough(statement, diagramBody) {
  if (statement.includes("```diagram")) return statement;
  const diagramSection = `### Visual Diagram\n\`\`\`diagram\n${diagramBody}\n\`\`\`\n\n`;
  if (statement.includes("### Worked Example Walkthrough")) {
    return statement.replace(
      "### Worked Example Walkthrough",
      `${diagramSection}### Worked Example Walkthrough`
    );
  }
  return `${statement}\n\n${diagramSection.trimEnd()}`;
}

async function main() {
  const dataPath = resolve(import.meta.dirname, "data/problems-100.json");
  const problems = JSON.parse(readFileSync(dataPath, "utf-8"));

  let updatedJsonCount = 0;
  for (const p of problems) {
    if (p.slug === "r-06-traffic-light-toggle") {
      p.topic = "Simulation";
      p.topicSlug = "simulation";
    }
    const diag = DIAGRAMS_FOR_EXISTING[p.slug];
    if (diag && !p.statement.includes("```diagram")) {
      p.statement = insertDiagramBeforeWalkthrough(p.statement, diag);
      updatedJsonCount += 1;
    }
  }

  writeFileSync(dataPath, JSON.stringify(problems, null, 2) + "\n", "utf-8");
  console.log(`Updated problems-100.json: added ${updatedJsonCount} diagrams, fixed r-06 topic.`);

  // Ensure Simulation topic exists
  const simTopic = await prisma.topic.upsert({
    where: { slug: "simulation" },
    update: { name: "Simulation" },
    create: {
      slug: "simulation",
      name: "Simulation",
      description: "DSA topic group: Simulation",
    },
    select: { id: true },
  });

  const arraysTopic = await prisma.topic.upsert({
    where: { slug: "arrays-hashing" },
    update: { name: "Arrays & Hashing" },
    create: {
      slug: "arrays-hashing",
      name: "Arrays & Hashing",
      description: "DSA topic group: Arrays & Hashing",
    },
    select: { id: true },
  });

  // Update DB for the 28 problems + r-06 topic
  let dbUpdated = 0;
  for (const p of problems) {
    if (DIAGRAMS_FOR_EXISTING[p.slug] || p.slug === "r-06-traffic-light-toggle") {
      const existing = await prisma.problem.findUnique({
        where: { slug: p.slug },
        select: { publishedVersionId: true },
      });
      if (existing?.publishedVersionId) {
        await prisma.problemVersion.update({
          where: { id: existing.publishedVersionId },
          data: { statement: p.statement },
        });
        if (p.slug === "r-06-traffic-light-toggle") {
          await prisma.problemVersionTopic.deleteMany({
            where: { problemVersionId: existing.publishedVersionId },
          });
          await prisma.problemVersionTopic.create({
            data: {
              problemVersionId: existing.publishedVersionId,
              topicId: simTopic.id,
            },
          });
        }
        dbUpdated += 1;
      }
    }
  }

  // Upgrade sum-two-values
  const sumTwo = await prisma.problem.findUnique({
    where: { slug: "sum-two-values" },
    select: { publishedVersionId: true },
  });
  if (sumTwo?.publishedVersionId) {
    const upgradedStatement = `### Problem Overview
A warehouse billing terminal receives two integer readings at the end of each shift: the base freight charge \`A\` and the surcharge adjustment \`B\`. Before generating the dispatch receipt, the terminal needs the exact combined total \`A + B\`. Both numbers can be negative (for credit adjustments) or large positive integers up to \`10^9\`, so make sure your arithmetic uses a 64-bit integer type where applicable.

### Task & Requirements
- **Objective:** Read two space-separated integers and print their sum.
- **Domain Context:** Warehouse billing terminal (Arrays & Hashing — Warmup I/O & 64-bit arithmetic).
- **Target Complexity:** \`O(1) time / O(1) space\`.

### Visual Diagram
\`\`\`diagram
Input Stream:  [  A = 12  ]   +   [  B = -5  ]
                     \\                 /
                      +---> [ Sum: 7 ] ---> stdout
\`\`\`

### Worked Example Walkthrough
- **Input:** \`12 -5\`
- **Output:** \`7\`
- **Why:** Combining base charge \`12\` with credit \`-5\` produces \`7\`.

### Implementation Notes
- Handle negative values, zeros, and values near \`±10^9\` without 32-bit overflow.`;

    await prisma.problemVersion.update({
      where: { id: sumTwo.publishedVersionId },
      data: {
        statement: upgradedStatement,
        inputFormat: "A single line containing two space-separated integers A and B.",
        outputFormat: "Print a single integer: A + B.",
      },
    });
    await prisma.problemVersionTopic.deleteMany({
      where: { problemVersionId: sumTwo.publishedVersionId },
    });
    await prisma.problemVersionTopic.create({
      data: {
        problemVersionId: sumTwo.publishedVersionId,
        topicId: arraysTopic.id,
      },
    });
    dbUpdated += 1;
  }

  console.log(`Database upgrade complete: updated ${dbUpdated} existing problems.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
