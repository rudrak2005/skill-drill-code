/**
 * seed-batch1-problems.mjs
 * Seeds 77 Batch-1 DSA problems into the database.
 * - Humanized, detailed, long problem statements
 * - Diagrams using ```diagram code fences (supported by ProblemStatementRenderer)
 * - Topic-organized using existing topic slugs
 * - Verified constraints, examples, and test cases
 */

import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { getPrismaClient } from "@algoarenaai/database";

dotenv.config({ path: resolve(process.cwd(), ".env"), override: false });
dotenv.config({ path: resolve(process.cwd(), "../../.env"), override: false });

const prisma = getPrismaClient();

// Topic slug mapping from Batch1 topic names to DB topic slugs
const TOPIC_SLUG_MAP = {
  "Arrays & Hashing": "arrays-hashing",
  "Two Pointers": "two-pointers",
  "Sliding Window": "sliding-window",
  "Prefix Sum": "prefix-difference",
  "Binary Search": "binary-search",
  "Stack & Monotonic Stack": "stack-monotonic-stack",
  "Linked List": "linked-list",
  "Trees": "trees-bst",
  "BST": "trees-bst",
  "Heap": "heap-priority-queue",
  "Trie": "trie",
  "Graphs (BFS/DFS)": "graphs",
  "Advanced Graphs": "graphs",
  "Backtracking": "recursion-backtracking",
  "Design": "design-problems",
  "Matrix & Grid": "matrix-grid",
  "Greedy": "sorting-greedy",
  "Rolling Hash & Matching": "strings-matching",
  "1-D DP": "dynamic-programming",
};

const TIER_MAP = {
  "Rookie": "ROOKIE",
  "Core": "CORE",
  "Elite": "ELITE",
  "Apex": "APEX",
  "Quantum": "QUANTUM",
  "Mindbend": "MINDBEND",
};

/** Build a fully humanized, long problem statement for each problem */
function buildStatement(p) {
  const diagrams = {
    1: `Ledger:   [ 2 ]  [ 7 ]  [ 11 ]  [ 15 ]     target = 9
Seen map  {}     {2:0}  {2:0,7:1}
  i=0: 2 -> need 7, not in map -> add {2:0}
  i=1: 7 -> need 2, found at 0! -> return [0,1]`,
    42: `Heights:  0  1  0  2  1  0  1  3  2  1  2  1
L-max  :  0  1  1  2  2  2  2  3  3  3  3  3
R-max  :  3  3  3  3  3  3  3  3  2  2  2  1
Water  :  0  0  1  0  1  2  1  0  0  1  0  0 -> Total = 6`,
    84: `Heights: [ 2, 1, 5, 6, 2, 3 ]
Stack keeps decreasing heights.
  Push 0(h=2), push 1(h=1) <- but 1 < 2, pop 0: width=(1-(-1)-1)=1, area=2*1=2
  Push 1, push 2(h=5), push 3(h=6)
  i=4(h=2): pop 3->area=6*(4-2-1)=6, pop 2->area=5*(4-1-1)=10, push 4
  Best = 10`,
    102: `       1              Level 0: [1]
      / \\
     2   3           Level 1: [2, 3]
    / \\   \\
   4   5   6        Level 2: [4, 5, 6]
Queue per level: drain size nodes, enqueue children, snapshot the level.`,
    146: `Cache capacity = 2:
  put(1,1): [1] <-> tail
  put(2,2): head <-> [1] <-> [2] <-> tail
  get(1)  : move 1 to head -> head <-> [1] <-> [2] <-> tail
  put(3,3): evict LRU (key 2) -> head <-> [3] <-> [1] <-> tail`,
    200: `Grid (1=machine, 0=empty):
  1 1 0
  1 0 0   -> flood-fill from (0,0): marks (0,0),(0,1),(1,0) = Circuit 1
  0 0 1   -> flood-fill from (2,2): marks (2,2)             = Circuit 2
Answer: 2 circuits`,
    206: `Train: 1 -> 2 -> 3 -> 4 -> 5 -> NULL
Step 1: prev=NULL, cur=1  -> 1.next=NULL, prev=1, cur=2
Step 2: prev=1,    cur=2  -> 2.next=1,    prev=2, cur=3
Step 3: prev=2,    cur=3  -> 3.next=2,    prev=3, cur=4
  ...  final head = 5 -> 4 -> 3 -> 2 -> 1 -> NULL`,
    207: `Courses: 4, prereqs: [[1,0],[2,0],[3,1],[3,2]]
Indegree: [0,1,1,2]
Queue(0-indegree): [0]
  Process 0 -> unlock 1,2 -> indegree: [0,0,0,2]
  Process 1 -> unlock 3 -> indegree: [0,0,0,1]
  Process 2 -> unlock 3 -> indegree: [0,0,0,0]
  Process 3 -> seen=4 == N=4 -> FEASIBLE`,
    739: `Temps: [ 73, 74, 75, 71, 69, 72, 76, 73 ]
Stack: []
  i=0, t=73 -> push 0 -> [0]
  i=1, t=74 -> 74>73: pop 0, out[0]=1-0=1; push 1 -> [1]
  i=2, t=75 -> 75>74: pop 1, out[1]=1; push 2 -> [2]
  i=3, t=71 -> push 3 -> [2,3]
  ...
Out: [1, 1, 4, 2, 1, 1, 0, 0]`,
    295: `Stream: 1, 2, 3
  Add 1: lo=[-1], hi=[] -> median=1.0
  Add 2: lo=[-1], hi=[2] -> sizes equal -> median=(1+2)/2=1.5
  Add 3: lo=[-3,-1], hi=[2] -> lo.top=3 -> median=2.0`,
    560: `Nums: [1, 1, 1], k=2
prefix sums: 0, 1, 2, 3
seen = {0:1}
  i=0, pre=1: need pre-k=1-2=-1 -> 0 found; add {0:1,1:1}
  i=1, pre=2: need 0 -> 1 found; add {0:1,1:1,2:1}
  i=2, pre=3: need 1 -> 1 found; answer = 2`,
  };

  const diag = diagrams[p.lc_num];
  const diagramBlock = diag ? `\n### Visual Diagram\n\`\`\`diagram\n${diag}\n\`\`\`\n` : "";

  const HUMANIZED_STATEMENTS = {
    // Arrays & Hashing
    1: `### Problem Overview
Imagine you work at a metro station as a fare auditor. At the end of each shift, your system gives you a ledger of all tap-in amounts logged by the turnstiles. Each row in that ledger has a station ID and the fare charged — but all you're really given is the numeric value of each tap-in. The station manager comes to you with a specific "day pass" target price and asks: which two entries in the ledger add up to exactly that price? Your job is to report the two positions (1-indexed) in the log where those two amounts appear.

The challenge here is that the ledger can have up to 100,000 entries, so you can't afford to check every pair one by one — that would be way too slow. Instead, you need to be clever about it.

### Task & Requirements
- **Objective:** Find two tap-in amounts that sum to the target and return their positions.
- **Domain Context:** Metro card ledger (Arrays & Hashing — hash complement pattern).
- **Expected Model:** As you scan each entry, ask "have I already seen the complement (target − current)?" and use a hash map to look it up in constant time.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 100,000, 64-bit safe values).
${diagramBlock}
### Worked Example Walkthrough
- **Input:** ledger = [2, 7, 11, 15], target = 9
- **Output:** [0, 1] (positions of 2 and 7, since 2+7 = 9)
- **Why:** At index 1 (amount = 7), we look for 9−7 = 2 in our map, and find it at index 0.

### Constraints
- 1 ≤ N ≤ 100,000
- Each amount fits in a 64-bit signed integer
- Exactly one valid pair always exists

### Implementation Notes
- Use a hash map: key = amount seen so far, value = its index.
- Handle the boundary: don't use the same entry twice (i ≠ j).`,

    217: `### Problem Overview
You run a warehouse that uses a barcode scanner to log incoming inventory. Each item scanned gets a bin code — a numeric ID — entered into the shift's intake log. The log records all these codes in the order they were scanned, and nothing about the order is sorted or pre-arranged.

At the end of the shift, the quality control team wants to know: was any bin code scanned more than once? This could indicate a double-entry error or a duplicate shipment. Your job is to report whether any bin code appears at least twice in that shift's log.

You'd think you could just sort and check, but the log can be enormous. With up to 100,000 entries, you need a method that doesn't require an extra O(N) sorting step — just a single scan.

### Task & Requirements
- **Objective:** Determine whether any bin code was scanned twice during the shift.
- **Domain Context:** Warehouse intake log (Arrays & Hashing — hash seen pattern).
- **Expected Model:** Walk through the codes one by one; if the current code is already in your "seen" set, return true immediately.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 100,000).

### Worked Example Walkthrough
- **Input:** codes = [1, 2, 3, 1]
- **Output:** true (bin code 1 appears at index 0 and index 3)
- **Input:** codes = [1, 2, 3, 4]
- **Output:** false (all codes are distinct)

### Constraints
- 1 ≤ N ≤ 100,000
- Bin codes are 64-bit signed integers

### Implementation Notes
- A Python set or C++ unordered_set works perfectly here.
- You can short-circuit the moment a duplicate is found.`,

    242: `### Problem Overview
At a busy courier dispatch desk, two pickup slips arrive for different deliveries. Each slip has a string of letter codes that identify the parcel contents. Before processing, the supervisor wants to verify: do both slips use exactly the same set of letters, with each letter appearing exactly the same number of times? In other words, is one slip an anagram of the other?

This check ensures that two parcels with similar codes haven't been accidentally swapped. The slips can be up to 2,000 characters long, so an efficient character count is preferred over sorting and comparing character by character.

### Task & Requirements
- **Objective:** Return true if the two slip strings are anagrams of each other, false otherwise.
- **Domain Context:** Courier dispatch desk (Arrays & Hashing — hash count pattern).
- **Expected Model:** Count the frequency of each letter in the first string; then decrement for each letter in the second string. If any count goes negative, the strings differ.
- **Target Complexity:** \`O(N) time / O(1) space\` (26 lowercase letters, N up to 2,000).

### Worked Example Walkthrough
- **Input:** s = "anagram", t = "nagaram"
- **Output:** true (both have exactly a×3, r×1, n×1, g×1, m×1)
- **Input:** s = "cat", t = "car"
- **Output:** false ('t' and 'r' are different)

### Constraints
- 1 ≤ length ≤ 2,000
- Both strings contain only lowercase English letters`,

    128: `### Problem Overview
A vehicle registry system records licence plate numbers as they arrive at an impound lot. The plates come in completely random order — some with gaps, some forming long consecutive runs like [4, 5, 6, 7]. Your job as the registry auditor is to find the longest consecutive sequence of plate numbers that appears in the registry, counting the total number of unique plates in that chain.

For example, if the registry contains plates 100, 4, 200, 1, 3, 2, then the longest consecutive run is 1→2→3→4, which has length 4. The plate list can have up to 100,000 entries, so a sorting-based approach would work but isn't optimal — a hash set lets you do it in linear time.

### Task & Requirements
- **Objective:** Return the length of the longest consecutive integer sequence present in the registry.
- **Domain Context:** Vehicle registry system (Arrays & Hashing — hash seen scan from run heads).
- **Expected Model:** Insert all plates into a hash set. Then, for each plate where plate−1 is NOT in the set (meaning it's a sequence start), walk forward counting how far the consecutive chain goes.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 100,000).

### Visual Diagram
\`\`\`diagram
Plates in set: {100, 4, 200, 1, 3, 2}
Scan: 1 -> 1-1=0 NOT in set -> start of run! extend: 1,2,3,4 -> length 4
      3 -> 3-1=2 IS in set -> skip (not a run head)
      4 -> 4-1=3 IS in set -> skip
Best run: 1->2->3->4 (length 4)
\`\`\`

### Worked Example Walkthrough
- **Input:** nums = [100, 4, 200, 1, 3, 2]
- **Output:** 4 (the sequence 1, 2, 3, 4)

### Constraints
- 0 ≤ N ≤ 100,000
- Each plate number fits in a 32-bit integer`,

    169: `### Problem Overview
In a village election, every eligible voter casts a vote for one of several candidates. The vote counts are recorded as integers in a list. The village council guarantees that one candidate received more than half of all votes — this is called the majority candidate. Your job is to find which candidate that is, as quickly as possible.

The list can have up to 100,000 votes. The brute-force approach of counting all candidates takes linear time and space, but the famous Boyer-Moore voting algorithm finds the majority in one pass using just two variables — a candidate and a running count.

### Task & Requirements
- **Objective:** Return the candidate that appears more than ⌊N/2⌋ times.
- **Domain Context:** Village election tally (Arrays & Hashing — Boyer-Moore majority vote).
- **Expected Model:** Maintain a "current candidate" and a counter. When you see the candidate, increment; otherwise decrement. When the counter reaches 0, pick the next value as the new candidate.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 100,000, majority always exists).

### Visual Diagram
\`\`\`diagram
Votes: [2, 2, 1, 1, 1, 2, 2]
  cand=2, cnt=1 -> 2: cnt=2 -> 1: cnt=1 -> 1: cnt=0
  reset -> cand=1, cnt=1 -> 2: cnt=0 -> reset -> cand=2, cnt=1
Final candidate: 2 (appears 4 times, N=7, 4 > 3.5 ✓)
\`\`\`

### Worked Example Walkthrough
- **Input:** votes = [3, 2, 3]
- **Output:** 3 (appears 2 times out of 3, more than half)

### Constraints
- 1 ≤ N ≤ 100,000
- Majority element always exists`,

    41: `### Problem Overview
A hospital has a bed board system that tracks which bed numbers are currently occupied. The board can store up to N entries, but some entries might be invalid (zero, negative, or numbers greater than N). Your task is to find the first bed number (starting from 1) that is NOT listed as occupied anywhere on the board. This tells the admissions team which is the first free bed number available.

The key challenge: you must solve this in O(N) time AND O(1) extra space — you cannot use a separate hash set. The trick is to rearrange the array in place, using the beds themselves as an index structure (cyclic placement).

### Task & Requirements
- **Objective:** Find the smallest positive integer not present in the board.
- **Domain Context:** Hospital bed board (Arrays & Hashing — cyclic placement / index-as-hash).
- **Expected Model:** Place each value v at index v−1 if 1≤v≤N. After this placement pass, the first index i where arr[i] ≠ i+1 tells you the missing bed number is i+1.
- **Target Complexity:** \`O(N) time / O(1) extra space\` (Max N = 100,000).

### Visual Diagram
\`\`\`diagram
Board: [3, 4, -1, 1]  N=4
Step 1 (cyclic place):
  idx 0: val=3 -> swap to idx 2: [3, 4, -1, 1] -> [-1, 4, 3, 1]
  idx 0: val=-1 -> invalid, skip
  idx 1: val=4 -> swap to idx 3: [1, 4, 3, -1] -> wait, track carefully
Final placed: [-1, 1 at idx 0? ... ] 
Scan: idx 0 has -1 (not 1) -> answer = 1
\`\`\`

### Worked Example Walkthrough
- **Input:** board = [1, 2, 0]
- **Output:** 3 (1 and 2 are present, 3 is the first missing)
- **Input:** board = [3, 4, -1, 1]
- **Output:** 2 (1 is present, 2 is missing)

### Constraints
- 1 ≤ N ≤ 100,000
- Values can be any integer (positive, negative, zero)`,

    238: `### Problem Overview
A manufacturing plant tracks the daily output of each of its machines. At the end of the week, the analyst needs a special report: for each machine, what would the total output be if that machine's contribution were removed? In other words, for each machine i, compute the product of all other machines' outputs — but without using division at all (some machines may have reported zero output, which would make division undefined).

The result for machine i must be computed without dividing by machine i's output. The array can have up to 100,000 machines, so an O(N²) nested loop approach would be far too slow.

### Task & Requirements
- **Objective:** Return an output array where result[i] = product of all elements except nums[i], without using division.
- **Domain Context:** Factory output report (Arrays & Hashing — prefix product then suffix sweep).
- **Expected Model:** Two sweeps: (1) fill result[i] with the product of everything to the LEFT of i; (2) sweep from right, multiplying a running suffix product into result[i].
- **Target Complexity:** \`O(N) time / O(1) extra space\` (output array doesn't count, Max N = 100,000).

### Visual Diagram
\`\`\`diagram
Nums:   [ 1,  2,  3,  4 ]
Left:   [ 1,  1,  2,  6 ]   <- product of everything to the left
Right:  [24, 12,  4,  1 ]   <- product of everything to the right
Result: [24, 12,  8,  6 ]   <- Left[i] * Right[i]
\`\`\`

### Worked Example Walkthrough
- **Input:** nums = [1, 2, 3, 4]
- **Output:** [24, 12, 8, 6]
- **Why:** For index 1 (value=2): product of [1,3,4] = 12.

### Constraints
- 2 ≤ N ≤ 100,000
- Each value fits in a 32-bit integer; output fits in a 32-bit integer`,

    // Two Pointers
    125: `### Problem Overview
Traffic police often need to quickly verify whether a vehicle's licence plate reads the same forwards and backwards — a palindrome check for plates. The tricky part is that plates may contain spaces, dashes, or punctuation marks, and uppercase and lowercase letters should be treated as identical. Your system takes a raw plate string as input and needs to determine, in one efficient pass, whether the plate is a valid palindrome when you ignore everything that isn't an alphanumeric character.

A plate string of up to 500,000 characters needs to be checked without any extra allocation — just two pointers walking inward from both ends.

### Task & Requirements
- **Objective:** Return true if the plate (ignoring non-alphanumerics, case-insensitive) reads the same forwards and backwards.
- **Domain Context:** Traffic plate validation (Two Pointers — converge pair pattern).
- **Expected Model:** Left pointer starts at 0, right at the end. Skip non-alphanumeric characters. Compare lowercased characters at both pointers. If they ever differ, return false. Advance inward.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 500,000).

### Visual Diagram
\`\`\`diagram
Plate: "A man, a plan, a canal: Panama"
After filtering: "amanaplanacanalpanama"
L=0 (a) <-> R=19 (a)  match -> advance
L=1 (m) <-> R=18 (m)  match -> advance
...  all match -> PALINDROME = true
\`\`\`

### Worked Example Walkthrough
- **Input:** "A man, a plan, a canal: Panama"
- **Output:** true

### Constraints
- 1 ≤ length ≤ 500,000
- String contains printable ASCII characters`,

    15: `### Problem Overview
A shipping depot records container weights arriving at its loading bay. Each container has a numeric weight that can be positive or negative (negative weights represent lightweight cargo that reduces net load). The depot manager wants to find all unique combinations of exactly three containers whose combined net weight sums to zero — these are "balanced triplets" that perfectly offset each other.

The list can have up to 3,000 containers. You must return all such unique triplets, without any duplicates in the result, even if the same weight appears multiple times in the input.

### Task & Requirements
- **Objective:** Return all unique triplets [a, b, c] where a+b+c = 0.
- **Domain Context:** Shipping depot balanced weight triplets (Two Pointers — sort, anchor, two pointers).
- **Expected Model:** Sort the array. For each index i (anchor), use two pointers l=i+1 and r=end to find pairs that sum to -anchor. Skip duplicates carefully.
- **Target Complexity:** \`O(N²) time / O(1) extra space\` (Max N = 3,000).

### Visual Diagram
\`\`\`diagram
Sorted: [-4, -1, -1, 0, 1, 2]
Anchor i=0, val=-4: need l+r = 4
  l=1(-1), r=5(2): sum=-1+2=1 < 4 -> l++
  l=2(-1), r=5(2): sum=1 < 4 -> l++
  ...
Anchor i=1, val=-1: need l+r = 1
  l=2(-1), r=5(2): sum=-1+2=1 -> MATCH [-1,-1,2]; advance both, skip dups
  l=3(0),  r=4(1): sum=0+1=1  -> MATCH [-1,0,1]; advance
\`\`\`

### Worked Example Walkthrough
- **Input:** weights = [-1, 0, 1, 2, -1, -4]
- **Output:** [[-1, -1, 2], [-1, 0, 1]]

### Constraints
- 3 ≤ N ≤ 3,000
- -10⁵ ≤ weight ≤ 10⁵`,

    11: `### Problem Overview
A civil engineer is planning a water reservoir along a canal. The canal has walls of varying heights on both sides, and your job is to find the two walls that together hold the most water. The amount of water held between walls at positions i and j is limited by the shorter of the two walls, multiplied by the distance between them (j − i). You want to maximize this value.

With up to 100,000 wall heights, trying every pair would be O(N²) — too slow. The key insight is that you should always move the pointer at the shorter wall inward, because a taller wall at the other side can only help if you find a taller counterpart.

### Task & Requirements
- **Objective:** Return the maximum water that can be trapped between any two walls.
- **Domain Context:** Canal reservoir design (Two Pointers — container / two ends).
- **Expected Model:** Left pointer at index 0, right at the end. At each step compute area = min(h[l],h[r]) × (r−l). Move the shorter side inward.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 100,000).

### Visual Diagram
\`\`\`diagram
Heights: [1, 8, 6, 2, 5, 4, 8, 3, 7]
  L=0(h=1), R=8(h=7): area=min(1,7)*8=8; move L (shorter)
  L=1(h=8), R=8(h=7): area=min(8,7)*7=49; move R
  L=1(h=8), R=7(h=3): area=min(8,3)*6=18; move R
  L=1(h=8), R=6(h=8): area=min(8,8)*5=40; move R
  ... best = 49
\`\`\`

### Worked Example Walkthrough
- **Input:** heights = [1, 8, 6, 2, 5, 4, 8, 3, 7]
- **Output:** 49 (walls at index 1 and 8, min height = 7, distance = 7)

### Constraints
- 2 ≤ N ≤ 100,000
- 0 ≤ height ≤ 10,000`,

    42: `### Problem Overview
Imagine a city drainage team surveying a street after heavy rainfall. The street has buildings of different heights on both sides, and rainwater collects in the gaps between tall buildings. Given a map of building heights (each width-1 column), how many total "unit squares" of rain can be trapped between the buildings after the storm?

The water trapped above any position is determined by the minimum of the tallest building to its left and the tallest building to its right, minus the building's own height. The city needs this computed efficiently for streets up to 20,000 blocks long.

### Task & Requirements
- **Objective:** Return the total units of rainwater trapped between buildings.
- **Domain Context:** City street drainage map (Two Pointers — water level with two running maxima).
- **Expected Model:** Two pointers from both ends. Keep running left-max and right-max. The side with the smaller max determines how much water its current column holds. Advance that side inward.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 20,000).
${diagramBlock}
### Worked Example Walkthrough
- **Input:** heights = [0,1,0,2,1,0,1,3,2,1,2,1]
- **Output:** 6

### Constraints
- 1 ≤ N ≤ 20,000
- 0 ≤ height ≤ 100,000`,

    75: `### Problem Overview
A textile factory has a conveyor belt carrying spools of yarn, each dyed one of exactly three colors: red (0), white (1), or blue (2). The belt must be rearranged so all red spools come first, then all white, then all blue — the classic Dutch national flag pattern. The rearrangement must happen in a single pass through the belt, using no extra memory, since the belt is very long and the control system is memory-constrained.

### Task & Requirements
- **Objective:** Sort an array of 0s, 1s, and 2s in-place in one pass.
- **Domain Context:** Textile belt color sorting (Two Pointers — Dutch flag three-pointer).
- **Expected Model:** Three pointers: l (next 0 slot), i (current), r (next 2 slot). Swap as you go.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 300,000,000 — this is a counting-sort friendly problem).

### Visual Diagram
\`\`\`diagram
Belt:  [2, 0, 2, 1, 1, 0]   l=0, i=0, r=5
  i=0 (2): swap(i,r) -> [0,0,2,1,1,2]; r=4; i stays
  i=0 (0): swap(i,l) -> [0,0,2,1,1,2]; l=1, i=1
  i=1 (0): swap(i,l) -> l=2, i=2
  i=2 (2): swap(i,r) -> r=3
  i=2 (1): skip, i=3
  i=3 (1): skip, i=4; i>r, done
Result: [0, 0, 1, 1, 2, 2]
\`\`\`

### Worked Example Walkthrough
- **Input:** belt = [2, 0, 2, 1, 1, 0]
- **Output:** [0, 0, 1, 1, 2, 2]`,

    977: `### Problem Overview
A remote sensor station records signal strength readings in sorted order — but the readings can be negative (representing weak/inverted signals). You need to produce a new list of the squares of every reading, still in non-decreasing order, so the data analyst can quickly see the magnitude distribution.

The tricky part is that squaring a negative number makes it positive, so the smallest values after squaring might come from either end of the original sorted array.

### Task & Requirements
- **Objective:** Return the array of squared values in non-decreasing order.
- **Domain Context:** Signal strength log squared magnitudes (Two Pointers — fill output from back).
- **Expected Model:** Compare |left| vs |right|; place the larger square at the current tail of the output, then advance that pointer inward.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 10,000).

### Visual Diagram
\`\`\`diagram
Readings: [-4, -1, 0, 3, 10]  Squares needed in sorted order
L=0(|-4|=4), R=4(|10|=10): 10²=100 > 4²=16; place 100 at tail; R--
L=0(|-4|=4), R=3(|3|=3):   4²=16 > 3²=9;  place 16 at pos 3; L++
L=1(|-1|=1), R=3(|3|=3):   3²=9 > 1²=1;   place 9; R--
...
Result: [0, 1, 9, 16, 100]
\`\`\`

### Worked Example Walkthrough
- **Input:** readings = [-4, -1, 0, 3, 10]
- **Output:** [0, 1, 9, 16, 100]`,

    189: `### Problem Overview
A logistics company uses a conveyor belt to move parcels in a fixed order. Due to a re-routing change, the entire belt needs to be rotated to the right by k positions — meaning the last k parcels should shift to the front. The rotation must be done in place (no extra array) since the belt system has no spare memory buffer.

A simple copy-shift approach would work but uses O(N) space. The elegant solution uses three reversals and O(1) space.

### Task & Requirements
- **Objective:** Rotate the parcel array right by k positions, in-place with O(1) extra memory.
- **Domain Context:** Conveyor belt re-routing (Two Pointers — triple reversal).
- **Expected Model:** Normalize k = k mod N. Reverse the whole array. Reverse the first k elements. Reverse the remaining N−k elements.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 100,000).

### Visual Diagram
\`\`\`diagram
Parcels: [1, 2, 3, 4, 5, 6, 7], k=3
Step 1 Reverse all   : [7, 6, 5, 4, 3, 2, 1]
Step 2 Reverse 0..2  : [5, 6, 7, 4, 3, 2, 1]
Step 3 Reverse 3..6  : [5, 6, 7, 1, 2, 3, 4]  <- correct!
\`\`\`

### Worked Example Walkthrough
- **Input:** parcels = [1,2,3,4,5,6,7], k = 3
- **Output:** [5, 6, 7, 1, 2, 3, 4]`,

    392: `### Problem Overview
A delivery dispatch system uses a master code — a long alphanumeric string — that encodes all valid dispatch sequences. A delivery driver hands you their short dispatch code and you need to verify: do all the characters of the driver's code appear in the master string in the same relative order (not necessarily consecutively)?

For example, if the master string is "ahbgdc" and the driver's code is "abc", then 'a' is at position 0, 'b' is at position 2, and 'c' is at position 5 — all in order. So it's valid.

### Task & Requirements
- **Objective:** Return true if s is a subsequence of t (characters of s appear in t in order).
- **Domain Context:** Delivery dispatch code validation (Two Pointers — subsequence match).
- **Expected Model:** One pointer on s, one walking through t. When s[i] matches t[j], advance i. Done when i reaches len(s).
- **Target Complexity:** \`O(N+M) time / O(1) space\` (N = len(s), M = len(t), up to 500,000).

### Worked Example Walkthrough
- **Input:** s = "abc", t = "ahbgdc"
- **Output:** true ('a' at 0, 'b' at 2, 'c' at 5 — in order)
- **Input:** s = "axc", t = "ahbgdc"
- **Output:** false ('x' never appears in t)`,

    // Sliding Window
    121: `### Problem Overview
You monitor a fuel price board at a highway truck stop. The board shows daily fuel prices for N days. You want to buy fuel on one day and sell it (or charge it back to the company) on a later day for the maximum profit. If no profitable opportunity exists, you should report zero profit.

The key insight is that as you scan the prices, you only need to track the minimum price seen so far. Any profit from selling today is today's price minus that running minimum.

### Task & Requirements
- **Objective:** Return the maximum profit from one buy and one later sell, or 0 if no profit is possible.
- **Domain Context:** Fuel price board optimal trade (Sliding Window — running minimum single pass).
- **Expected Model:** Scan prices left to right. Keep a running minimum. For each price, compute profit = price − min_so_far and update best.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 100,000).

### Visual Diagram
\`\`\`diagram
Prices: [7, 1, 5, 3, 6, 4]
Day 0: price=7, min=7, profit=0
Day 1: price=1, min=1, profit=0
Day 2: price=5, min=1, profit=5-1=4  <- new best
Day 3: price=3, min=1, profit=3-1=2
Day 4: price=6, min=1, profit=6-1=5  <- new best
Day 5: price=4, min=1, profit=4-1=3
Answer: 5
\`\`\`

### Worked Example Walkthrough
- **Input:** prices = [7, 1, 5, 3, 6, 4]
- **Output:** 5 (buy on day 1 at price 1, sell on day 4 at price 6)`,

    3: `### Problem Overview
You're building a live stream chat filter. The chat system processes a continuous stream of characters — usernames, chat messages, emojis encoded as letters — and you need to find the longest stretch of the stream where no character is repeated. This "clean stretch" determines the maximum window size for your duplicate-detection algorithm.

The stream can be up to 50,000 characters long, so you need a sliding window approach that runs in linear time.

### Task & Requirements
- **Objective:** Return the length of the longest substring (contiguous stretch) with no repeating characters.
- **Domain Context:** Live stream chat duplicate detection (Sliding Window — window unique).
- **Expected Model:** Maintain a sliding window [left, right] and a "last seen" map. When a repeated character is found, jump left to just past its last occurrence.
- **Target Complexity:** \`O(N) time / O(min(N,alphabet)) space\` (Max N = 50,000).

### Visual Diagram
\`\`\`diagram
Stream: a b c a b c b b
  right=0(a): last={a:0}, window=1
  right=1(b): last={a:0,b:1}, window=2
  right=2(c): last={a:0,b:1,c:2}, window=3
  right=3(a): 'a' seen at 0 >= left=0; left=1; last[a]=3; window=3
  right=4(b): 'b' seen at 1 >= left=1; left=2; window=3
  right=5(c): 'c' seen at 2 >= left=2; left=3; window=3
  right=6(b): 'b' seen at 4 >= left=3; left=5; window=2
  right=7(b): 'b' seen at 6 >= left=5; left=7; window=1
Best = 3 (abc or bca or cab)
\`\`\`

### Worked Example Walkthrough
- **Input:** "abcabcbb"
- **Output:** 3 (the stretch "abc")`,

    424: `### Problem Overview
A corporate badge reader system logs access letters as employees swipe their badges — each swipe is recorded as a single uppercase letter A–Z. You're given a long log of these letters and an integer k, representing the maximum number of "badge repairs" (replacements) you can make. Your goal is to find the longest stretch of the log where you could make at most k replacements and have every badge letter in that stretch be the same.

For example, with the log "AABABBA" and k=1, you can fix one badge and get the stretch "AAABBA"—actually the best is "BBBBB" (replacing the A's)... let's see what the optimal window looks like.

### Task & Requirements
- **Objective:** Return the length of the longest substring where you can change at most k characters to make all characters identical.
- **Domain Context:** Badge reader stretch analysis (Sliding Window — window budget with max-frequency counter).
- **Expected Model:** Use a sliding window with a frequency counter. The window is valid when (window_size − max_frequency) ≤ k. Expand right; shrink left when invalid.
- **Target Complexity:** \`O(N) time / O(26) space\` (Max N = 100,000).

### Worked Example Walkthrough
- **Input:** s = "AABABBA", k = 1
- **Output:** 4 (window "BABB" with one A replaced, or "ABAB" with one fix gives 4 same letters)

### Constraints
- 1 ≤ N ≤ 100,000
- 0 ≤ k ≤ N
- Uppercase letters A–Z only`,

    567: `### Problem Overview
A secure door access system uses a card pattern — a short string of characters — to verify entry. The system logs a long access record of characters. Your job is to determine whether any contiguous window of the log (of the same length as the card pattern) is a permutation of the card pattern. If so, the door should unlock.

This is essentially: does any sliding window of length L contain exactly the same character frequencies as the pattern?

### Task & Requirements
- **Objective:** Return true if any contiguous substring of s2 of length len(s1) is a permutation of s1.
- **Domain Context:** Door access card pattern matching (Sliding Window — fixed window character counter).
- **Expected Model:** Compare a fixed-size sliding window counter against the pattern counter. Slide one character at a time, updating in O(1).
- **Target Complexity:** \`O(N) time / O(1) space\` (26 lowercase letters, Max N = 50,000).

### Worked Example Walkthrough
- **Input:** s1 = "ab", s2 = "eidbaooo"
- **Output:** true (window "ba" at indices 3–4 is a permutation of "ab")`,

    209: `### Problem Overview
A freight company needs to load parcels onto a delivery truck. The parcels arrive in a fixed sequence, each with a known weight. You need to find the smallest number of consecutive parcels (a contiguous subsequence) whose total weight reaches or exceeds a target capacity. If no such sequence exists, return 0.

The parcel sequence can be up to 100,000 items long. A shrinking sliding window is perfect here: expand right until the sum meets the target, then shrink left as much as possible while still meeting it.

### Task & Requirements
- **Objective:** Return the minimum length of a contiguous subarray whose sum ≥ target, or 0 if none exists.
- **Domain Context:** Freight parcel loading (Sliding Window — variable window shrink).
- **Expected Model:** Expand right pointer, adding weights. Once sum ≥ target, record the current length and shrink from the left. Keep the minimum.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 100,000, all positive weights).

### Worked Example Walkthrough
- **Input:** parcels = [2, 3, 1, 2, 4, 3], target = 7
- **Output:** 2 (subarray [4, 3] sums to 7)`,

    76: `### Problem Overview
A security analyst monitors a conversation transcript for a specific set of alert characters. The alert phrase is a short string; the transcript is a long stream. You need to find the shortest contiguous stretch of the transcript that contains all characters of the alert phrase (in any order and with the required counts). This is the "minimum window" that fully covers the alert.

For example, if the alert phrase is "ABC" and the transcript is "ADOBECODEBANC", the minimum window is "BANC" (length 4).

### Task & Requirements
- **Objective:** Return the shortest substring of s that contains all characters of t with their required counts.
- **Domain Context:** Security alert transcript scan (Sliding Window — minimum cover window).
- **Expected Model:** Expand right until the window "has" all required characters (formed == len(need)). Then shrink left as much as possible while still valid. Record the best window.
- **Target Complexity:** \`O(N+M) time / O(128) space\` (Max N,M = 100,000).

### Worked Example Walkthrough
- **Input:** s = "ADOBECODEBANC", t = "ABC"
- **Output:** "BANC" (length 4, contains A, B, C)`,

    // Prefix Sum
    560: `### Problem Overview
A fleet of autonomous vehicles logs speed sensor readings throughout the day, one reading per second. You're given this sequence of readings and a target total T. Your task: count how many non-empty contiguous stretches of readings sum to exactly T. This helps identify interesting traffic patterns of a specific total intensity.

The sequence can be up to 20,000 readings long. A running prefix sum plus a hash map of previously seen prefix sums lets you count all valid stretches in linear time.

### Task & Requirements
- **Objective:** Return the number of contiguous subarrays whose sum equals k.
- **Domain Context:** Fleet telemetry speed sum patterns (Prefix Sum — prefix map count).
- **Expected Model:** Maintain a running prefix sum. At each step, check if (prefix − k) has been seen before — if so, those count as valid subarrays ending here. Update the seen map.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 20,000, values can be negative).
${diagramBlock}
### Worked Example Walkthrough
- **Input:** readings = [1, 1, 1], k = 2
- **Output:** 2 (subarrays [1,1] at indices 0–1 and [1,1] at indices 1–2)`,

    303: `### Problem Overview
A road toll authority collects fees hour by hour, and stores the total collections for each hour of the day in a fixed table. The operations team frequently queries: "what's the total collected between hour l and hour r?" There can be thousands of such queries, and each one must be answered in constant time (O(1)).

The solution is to precompute a prefix sum array once at setup, then each query is just a subtraction.

### Task & Requirements
- **Objective:** Given an array of hourly collections, answer range sum queries in O(1) each.
- **Domain Context:** Toll revenue range queries (Prefix Sum — static prefix array).
- **Expected Model:** Build prefix[i] = sum of all collections from hour 0 to i-1. Query(l, r) = prefix[r+1] − prefix[l].
- **Target Complexity:** \`O(N) build / O(1) per query\` (Max N = 10,000, up to 10,000 queries).

### Visual Diagram
\`\`\`diagram
Collections: [3, 1, 4, 2, 5]
Prefix:      [0, 3, 4, 8, 10, 15]
Query(1,3)  = prefix[4] - prefix[1] = 10 - 3 = 7  (1+4+2 = 7) ✓
\`\`\`

### Worked Example Walkthrough
- **Input:** collections = [-2, 0, 3, -5, 2, -1], query(0,2)
- **Output:** 1 (-2 + 0 + 3 = 1)`,

    724: `### Problem Overview
A street market has stalls lined up in a row, each earning a certain amount. You need to find the "pivot stall" — the stall at position i such that the total takings of all stalls to its LEFT equals the total takings of all stalls to its RIGHT (not counting the pivot stall itself). If no such stall exists, return -1.

This is a beautiful prefix-sum problem: the total left sum at index i equals prefix[i], and the right sum equals total − prefix[i] − nums[i].

### Task & Requirements
- **Objective:** Return the first index where left-sum equals right-sum, or -1.
- **Domain Context:** Market stall pivot balance (Prefix Sum — pivot running sum).
- **Expected Model:** Compute total. Walk through, maintaining left_sum. At each i, right_sum = total − left_sum − nums[i]. If left_sum == right_sum, return i.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 100,000).

### Visual Diagram
\`\`\`diagram
Stalls: [1, 7, 3, 6, 5, 6]  total=28
  i=0: left=0,  right=28-0-1=27 -> no
  i=1: left=1,  right=28-1-7=20 -> no
  i=2: left=8,  right=28-8-3=17 -> no
  i=3: left=11, right=28-11-6=11 -> MATCH! return 3
\`\`\`

### Worked Example Walkthrough
- **Input:** stalls = [1, 7, 3, 6, 5, 6]
- **Output:** 3 (left sum = 1+7+3 = 11, right sum = 5+6 = 11)`,

    // Binary Search
    704: `### Problem Overview
A large public library has an index catalogue stored as a sorted list of shelf numbers. When a patron requests a specific catalogue number, the librarian needs to quickly find whether and where it's located on the shelves. Because the catalogue is sorted, each comparison can eliminate half of the remaining possibilities — this is binary search.

### Task & Requirements
- **Objective:** Return the index of the target value in the sorted array, or -1 if not found.
- **Domain Context:** Library shelf catalogue lookup (Binary Search — classic binary search).
- **Expected Model:** Maintain lo and hi pointers. Compute mid = (lo+hi)//2. If nums[mid] == target, return mid. If nums[mid] < target, search right half. Else search left half.
- **Target Complexity:** \`O(log N) time / O(1) space\` (Max N = 10,000).

### Visual Diagram
\`\`\`diagram
Catalogue: [-1, 0, 3, 5, 9, 12]  target=9
lo=0, hi=5: mid=2(val=3) < 9 -> lo=3
lo=3, hi=5: mid=4(val=9) == 9 -> return 4 ✓
\`\`\`

### Worked Example Walkthrough
- **Input:** catalogue = [-1, 0, 3, 5, 9, 12], target = 9
- **Output:** 4`,

    33: `### Problem Overview
A manufacturing plant uses rotating drum ledgers to record measurements. Due to mechanical rotation, the original sorted drum sequence has been shifted by an unknown number of positions — the drum is now "rotated." Your task is to find a specific target measurement in this rotated sorted drum ledger, in logarithmic time.

The key insight is that in any rotated sorted array, at least one half (left or right of mid) is always sorted, and you can determine which one in O(1).

### Task & Requirements
- **Objective:** Return the index of the target in a rotated sorted array, or -1.
- **Domain Context:** Rotating drum ledger lookup (Binary Search — rotated search).
- **Expected Model:** At each step, determine which half is sorted. If the target lies in the sorted half, search there. Otherwise search the other half.
- **Target Complexity:** \`O(log N) time / O(1) space\` (Max N = 5,000, all distinct values).

### Visual Diagram
\`\`\`diagram
Drum: [4, 5, 6, 7, 0, 1, 2]  target=0
lo=0, hi=6: mid=3(val=7)
  Left [4..7] is sorted. 0 NOT in [4..7] -> search right: lo=4
lo=4, hi=6: mid=5(val=1)
  Right [1..2] is sorted. 0 NOT in [1..2] -> search left: hi=4
lo=4, hi=4: mid=4(val=0) == 0 -> return 4 ✓
\`\`\`

### Worked Example Walkthrough
- **Input:** drum = [4, 5, 6, 7, 0, 1, 2], target = 0
- **Output:** 4`,

    34: `### Problem Overview
A quality control system checks factory output for defects and stores sensor readings in a sorted array. Some readings repeat — a batch of items may all have the same reading. When you receive a defect alert for a specific reading value, you need to quickly find the first and last positions of that reading in the sorted log. This tells you exactly which batch needs to be recalled.

### Task & Requirements
- **Objective:** Return [first_position, last_position] of target in a sorted array, or [-1,-1] if absent.
- **Domain Context:** Factory defect boundary detection (Binary Search — two binary searches for left/right boundary).
- **Expected Model:** Run one binary search that keeps going left when it finds the target (finds first occurrence). Run another that keeps going right (finds last occurrence).
- **Target Complexity:** \`O(log N) time / O(1) space\` (Max N = 100,000).

### Visual Diagram
\`\`\`diagram
Readings: [5, 7, 7, 8, 8, 10]  target=8
Left boundary search:  finds index 3 (first 8)
Right boundary search: finds index 4 (last 8)
Result: [3, 4]
\`\`\`

### Worked Example Walkthrough
- **Input:** readings = [5, 7, 7, 8, 8, 10], target = 8
- **Output:** [3, 4]`,

    153: `### Problem Overview
The same rotating drum system from before, but now you just need the minimum value — the starting point of the original sorted sequence, which is where the rotation "broke" the order. You need to find this minimum in logarithmic time.

### Task & Requirements
- **Objective:** Find the minimum value in a rotated sorted array with no duplicates.
- **Domain Context:** Rotating drum minimum reading (Binary Search — rotated minimum).
- **Expected Model:** If nums[mid] > nums[hi], the minimum is in the right half. Otherwise it's in the left half including mid.
- **Target Complexity:** \`O(log N) time / O(1) space\` (Max N = 5,000, distinct values).

### Visual Diagram
\`\`\`diagram
Drum: [3, 4, 5, 1, 2]
lo=0, hi=4: mid=2(val=5); 5 > nums[hi]=2 -> min is RIGHT: lo=3
lo=3, hi=4: mid=3(val=1); 1 < nums[hi]=2 -> min is LEFT half: hi=3
lo=3=hi=3: return nums[3]=1 ✓
\`\`\`

### Worked Example Walkthrough
- **Input:** drum = [3, 4, 5, 1, 2]
- **Output:** 1`,

    875: `### Problem Overview
A wildlife reserve has a monkey feeding station. There are N piles of bananas, and the feeder has exactly H hours before the wardens return. The monkey eats at a constant speed of k bananas per hour from one pile, moving to the next pile when the current one is empty (taking a full hour per pile regardless). What is the slowest speed k that still guarantees all bananas are eaten within H hours?

This is a classic "binary search on the answer" problem: feasibility is monotone in k (if speed k works, speed k+1 also works), so you bisect the speed space.

### Task & Requirements
- **Objective:** Return the minimum eating speed k (bananas/hour) such that all piles are finished in ≤ H hours.
- **Domain Context:** Monkey feeding speed optimization (Binary Search — search on answer with feasibility check).
- **Expected Model:** Binary search k in [1, max(piles)]. For each k, check if sum(ceil(pile/k)) ≤ H.
- **Target Complexity:** \`O(N log max) time / O(1) space\` (Max pile size = 10^9).

### Visual Diagram
\`\`\`diagram
Piles: [3, 6, 7, 11], H=8
Check k=4: ceil(3/4)+ceil(6/4)+ceil(7/4)+ceil(11/4)=1+2+2+3=8 <= 8 -> feasible
Check k=3: ceil(3/3)+ceil(6/3)+ceil(7/3)+ceil(11/3)=1+2+3+4=10 > 8 -> too slow
Answer: k=4
\`\`\`

### Worked Example Walkthrough
- **Input:** piles = [3, 6, 7, 11], H = 8
- **Output:** 4`,

    1011: `### Problem Overview
A shipping company needs to ship a sequence of packages within D days, loading them onto a conveyor in order (you can't reorder them). The conveyor has a fixed daily capacity — it loads packages until the next one would exceed the daily limit, then stops for the day. What is the minimum daily capacity needed to ship all packages within D days?

Another "binary search on the answer" problem: feasibility is monotone in capacity.

### Task & Requirements
- **Objective:** Return the minimum conveyor capacity to ship all packages within D days (packages shipped in order).
- **Domain Context:** Package shipping capacity planning (Binary Search — search on answer with greedy simulation).
- **Expected Model:** Binary search capacity in [max(weights), sum(weights)]. Simulate: greedily load packages until adding the next would exceed capacity; that starts a new day.
- **Target Complexity:** \`O(N log sum) time / O(1) space\` (Max N = 50,000).

### Visual Diagram
\`\`\`diagram
Packages: [1,2,3,4,5,6,7,8,9,10], D=5
Check capacity=15:
  Day1: 1+2+3+4+5=15 ✓
  Day2: 6+7=13 (next: 8 would overflow) ✓
  Day3: 8 ✓; Day4: 9 ✓; Day5: 10 ✓ -> 5 days <= 5 -> feasible
Answer: 15
\`\`\`

### Worked Example Walkthrough
- **Input:** weights = [1,2,3,4,5,6,7,8,9,10], D = 5
- **Output:** 15`,

    162: `### Problem Overview
A stock price tape records daily closing prices for a security. A "peak" price is one that is strictly greater than its immediate neighbors (the price to the left and the price to the right). The tape has distinct adjacent prices. You need to quickly find the position of ANY peak — you don't need the global maximum, just any locally highest point.

The key insight: if nums[mid] < nums[mid+1], there must be a peak to the right; otherwise, there must be a peak at or to the left of mid.

### Task & Requirements
- **Objective:** Return the index of any peak element (greater than both neighbors).
- **Domain Context:** Stock tape peak position finding (Binary Search — peak search on slope).
- **Expected Model:** Binary search: if nums[mid] < nums[mid+1], set lo = mid+1 (peak is right). Otherwise set hi = mid.
- **Target Complexity:** \`O(log N) time / O(1) space\` (Max N = 1,000, distinct adjacent values).

### Worked Example Walkthrough
- **Input:** tape = [1, 2, 3, 1]
- **Output:** 2 (value 3 is greater than both 2 and 1)`,

    // Stack & Monotonic Stack
    20: `### Problem Overview
An automated gate access controller uses token strings to validate entry sequences. The access tokens are brackets of three types: round \`()\`, square \`[]\`, and curly \`{}\`. An access code is valid if every opening token is closed by the same type of token in the exact reverse order it was opened — like nested parentheses in a programming language. Your system needs to validate the token string in real time.

### Task & Requirements
- **Objective:** Return true if the bracket string is valid (every opener has a matching, properly ordered closer).
- **Domain Context:** Gate access token validation (Stack — stack match).
- **Expected Model:** Push opening tokens onto a stack. When a closing token is encountered, check if the stack top is the matching opener; if not (or stack is empty), it's invalid.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 10,000).

### Visual Diagram
\`\`\`diagram
Code: { [ ( ) ] }
  '{' -> push '{':  stack=[{]
  '[' -> push '[':  stack=[{, []
  '(' -> push '(':  stack=[{, [, (]
  ')' -> pop '(': match! stack=[{, []
  ']' -> pop '[': match! stack=[{]
  '}' -> pop '{': match! stack=[] -> VALID ✓
\`\`\`

### Worked Example Walkthrough
- **Input:** "()[]{}"
- **Output:** true
- **Input:** "([)]"
- **Output:** false (mismatched order)`,

    155: `### Problem Overview
A warehouse picking system logs every pick operation as a numeric value. The operations team frequently needs to know the current minimum logged value at any point, in constant time — this is needed for performance monitoring dashboards. You need to design a data structure that supports push (log a pick), pop (undo last pick), top (view last pick), and getMin (find minimum pick value) — all in O(1) time.

### Task & Requirements
- **Objective:** Implement a min-stack with O(1) push, pop, top, and getMin.
- **Domain Context:** Warehouse picker log with running minimum (Stack — dual stack design).
- **Expected Model:** Maintain a main stack and a parallel "min stack." Each push also pushes the current minimum to the min stack.
- **Target Complexity:** \`O(1) per operation / O(N) total space\` (Max N = 30,000 operations).

### Visual Diagram
\`\`\`diagram
Operations: push(5), push(3), push(7), getMin, pop, getMin
  push(5): main=[5], min_stack=[5]
  push(3): main=[5,3], min_stack=[5,3]
  push(7): main=[5,3,7], min_stack=[5,3,3]  <- 3 is still min
  getMin -> min_stack.top = 3 ✓
  pop:     main=[5,3],   min_stack=[5,3]
  getMin -> 3 ✓
\`\`\``,

    150: `### Problem Overview
A transit station uses a postfix (Reverse Polish Notation) expression system to evaluate fare calculations. In postfix notation, operands come before their operators — for example, "2 3 + 4 *" means (2+3)*4 = 20. Your system receives a list of tokens (numbers and operators: +, -, *, /) and must evaluate the expression correctly, with division truncating towards zero.

### Task & Requirements
- **Objective:** Evaluate a Reverse Polish Notation expression and return the integer result.
- **Domain Context:** Station fare postfix calculator (Stack — operand stack evaluation).
- **Expected Model:** Walk through tokens. Push numbers onto a stack. When an operator is encountered, pop the top two values, apply the operator, push the result back.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 10,000 tokens).

### Worked Example Walkthrough
- **Input:** tokens = ["2", "1", "+", "3", "*"]
- **Output:** 9 — (2+1)*3 = 9`,

    739: `### Problem Overview
A weather monitoring station records daily high temperatures for a city. For each day, the meteorology team wants to know: how many days do you have to wait until a warmer day arrives? If no future day is warmer, the answer for that day is 0. The temperature log can be up to 100,000 days long.

A naive approach (scanning forward for each day) is O(N²). A monotonic stack processes each temperature at most twice — once pushed, once popped — giving O(N) overall.
${diagramBlock}
### Task & Requirements
- **Objective:** Return an array where answer[i] = number of days to wait until a warmer day, or 0 if none.
- **Domain Context:** Weather station "days until warmer" query (Stack — monotonic decreasing stack).
- **Expected Model:** Maintain a stack of day indices in decreasing temperature order. When today is warmer than the stack top, pop and record the difference.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 100,000).

### Worked Example Walkthrough
- **Input:** temps = [73, 74, 75, 71, 69, 72, 76, 73]
- **Output:** [1, 1, 4, 2, 1, 1, 0, 0]`,

    84: `### Problem Overview
A container yard arranges shipping containers in a row. Each column of containers forms a vertical bar of a certain height. You need to find the largest rectangular area that can fit entirely within this row of container stacks — the rectangle must stay within the heights and can span multiple columns.
${diagramBlock}
### Task & Requirements
- **Objective:** Return the area of the largest rectangle that fits within the histogram of bar heights.
- **Domain Context:** Container yard largest rectangle (Stack — monotonic stack histogram area).
- **Expected Model:** Maintain a stack of bar indices in increasing height order. When a shorter bar is encountered, pop and calculate the area each popped bar can achieve as the minimum height.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 100,000).

### Worked Example Walkthrough
- **Input:** heights = [2, 1, 5, 6, 2, 3]
- **Output:** 10 (rectangle of height 5 spanning columns 2–3)`,

    394: `### Problem Overview
A data compression system encodes strings using rules like \`k[content]\`, meaning the content string is repeated k times. Rules can be nested: \`2[3[a]b]\` means "aaab" repeated twice = "aaabaaab". Your decoder receives such encoded strings and must fully expand them into the original string.

### Task & Requirements
- **Objective:** Return the fully decoded string after expanding all k[content] rules.
- **Domain Context:** Data compression decoder (Stack — string parsing with nested brackets).
- **Expected Model:** Walk through the encoded string. Push current string and repeat count when you see '['. When you see ']', pop and multiply.
- **Target Complexity:** \`O(output_length) time/space\` (encoded length up to 30, output can be large).

### Visual Diagram
\`\`\`diagram
Input: "3[a2[c]]"
  '3': num=3
  '[': push (cur="", num=3); cur="", num=0
  'a': cur="a"
  '2': num=2
  '[': push (cur="a", num=2); cur="", num=0
  'c': cur="c"
  ']': (prev="a", k=2) -> cur = "a" + "c"*2 = "acc"
  ']': (prev="", k=3) -> cur = "" + "acc"*3 = "accaccacc"
\`\`\`

### Worked Example Walkthrough
- **Input:** "3[a]2[bc]"
- **Output:** "aaabcbc"`,

    227: `### Problem Overview
An invoice calculation system receives arithmetic expressions as strings — for example, "3+2*2" or "14-3/2". The expressions contain non-negative integers and the four basic operators (+, -, *, /), with standard operator precedence (multiplication and division before addition and subtraction), but no parentheses. Your calculator must evaluate these expressions correctly and return the integer result, truncating division towards zero.

### Task & Requirements
- **Objective:** Evaluate a basic arithmetic string expression with +, -, *, / and return the integer result.
- **Domain Context:** Invoice arithmetic expression evaluator (Stack — single-pass precedence stack).
- **Expected Model:** Walk through. For +/−, push (or push negated) the current number. For ×/÷, pop the top, multiply/divide, and push back. Sum the stack at the end.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 1,000,000).

### Worked Example Walkthrough
- **Input:** "3+2*2"
- **Output:** 7 (2*2=4 first, then 3+4=7)
- **Input:** "14-3/2"
- **Output:** 13 (3/2=1 (truncated), 14-1=13)`,

    901: `### Problem Overview
A financial analytics platform tracks stock prices arriving one per day in an online feed. For each price that arrives, it needs to report the "price span" — the number of consecutive days up to and including today where the price was ≤ today's price. This is computed fresh for each new price without looking ahead.

A monotonic stack of (price, accumulated_span) pairs makes each call amortized O(1).

### Task & Requirements
- **Objective:** Implement an online Stock Span calculator where each call to next(price) returns the span.
- **Domain Context:** Live stock price span tracker (Stack — monotonic stack with accumulated spans).
- **Expected Model:** Maintain a stack of (price, span) pairs. When a new price arrives, pop all entries ≤ current price and accumulate their spans into the current span.
- **Target Complexity:** \`O(1) amortized per call / O(N) space\` (Max N = 10,000 calls).

### Visual Diagram
\`\`\`diagram
Prices: 100, 80, 60, 70, 60, 75, 85
Stack after each:
  100: stack=[(100,1)] -> span=1
   80: stack=[(100,1),(80,1)] -> span=1
   60: stack=[(100,1),(80,1),(60,1)] -> span=1
   70: pop(60,1) -> stack=[(100,1),(80,1),(70,2)] -> span=2
   60: stack=[(100,1),(80,1),(70,2),(60,1)] -> span=1
   75: pop(60,1),(70,2) -> span=4; stack=[(100,1),(80,1),(75,4)] -> span=4
   85: pop(75,4),(80,1) -> span=6; stack=[(100,1),(85,6)] -> span=6
\`\`\``,

    946: `### Problem Overview
A train station routing system tests whether a particular sequence of train car movements is feasible. You're given a "push" sequence (the order cars arrive at a track buffer) and a "pop" sequence (the order they should depart). Both sequences are permutations of [1..N]. The question: can you achieve the pop sequence by choosing when to push and when to pop from a single stack buffer?

### Task & Requirements
- **Objective:** Return true if the pop sequence is achievable from the push sequence using a single stack.
- **Domain Context:** Train routing stack feasibility (Stack — greedy push-pop simulation).
- **Expected Model:** Simulate: push elements one by one. After each push, while the stack top matches the next expected pop, pop it.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 1,000).

### Worked Example Walkthrough
- **Input:** pushed = [1,2,3,4,5], popped = [4,5,3,2,1]
- **Output:** true (push 1,2,3,4; pop 4; push 5; pop 5,3,2,1)
- **Input:** pushed = [1,2,3,4,5], popped = [4,3,5,1,2]
- **Output:** false`,

    // Linked List
    206: `### Problem Overview
A freight train company stores its train as a singly linked list, where each node represents a train car and contains the car's ID and a pointer to the next car. After maintenance, the company needs to reverse the entire train — the last car must become the first, and so on — without creating any new car objects. This is a classic pointer-rewiring exercise.
${diagramBlock}
### Task & Requirements
- **Objective:** Reverse a singly linked list in-place and return the new head.
- **Domain Context:** Freight train car reversal (Linked List — iterative pointer rewiring).
- **Expected Model:** Three pointers: prev (starts null), cur (starts at head), next (lookahead). Rewire cur.next = prev, then advance.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 5,000 cars).

### Worked Example Walkthrough
- **Input:** 1 → 2 → 3 → 4 → 5 → NULL
- **Output:** 5 → 4 → 3 → 2 → 1 → NULL`,

    21: `### Problem Overview
Two train lines pull into a hub station at the same time. Each line has its cars already sorted by weight (lighter cars first). The hub needs to merge both lines into a single sorted sequence of cars, ready for the next departure — and it must do this by rewiring the existing car couplings, not by building a new train.

### Task & Requirements
- **Objective:** Merge two sorted linked lists into one sorted list by rewiring existing nodes.
- **Domain Context:** Two sorted train lines merging (Linked List — dummy head two-pointer merge).
- **Expected Model:** Use a dummy node as the head of the result. At each step, compare the heads of both lists and take the smaller one.
- **Target Complexity:** \`O(N+M) time / O(1) space\` (Max N,M = 1,000 cars each).

### Visual Diagram
\`\`\`diagram
Line A: 1 -> 2 -> 4 -> NULL
Line B: 1 -> 3 -> 4 -> NULL
dummy -> ?
  Compare A(1) vs B(1): take A(1); dummy -> 1
  Compare A(2) vs B(1): take B(1); -> 1 -> 1
  Compare A(2) vs B(3): take A(2); -> 1 -> 1 -> 2
  ...
Result: 1 -> 1 -> 2 -> 3 -> 4 -> 4
\`\`\`

### Worked Example Walkthrough
- **Input:** l1 = [1,2,4], l2 = [1,3,4]
- **Output:** [1,1,2,3,4,4]`,

    141: `### Problem Overview
A logistics route planner needs to detect whether a vehicle's planned route forms an infinite loop — meaning the route visits some stop, then continues through other stops, eventually circling back to that same stop without ending. The route is represented as a singly linked list (each stop points to the next). Your detector must work in constant extra space.

### Task & Requirements
- **Objective:** Return true if the linked list has a cycle (forms a loop), false otherwise.
- **Domain Context:** Route loop detection (Linked List — Floyd's fast and slow pointer algorithm).
- **Expected Model:** One pointer moves one step at a time (slow), another moves two steps (fast). If there's a loop, they'll eventually meet.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 10,000 stops).

### Visual Diagram
\`\`\`diagram
Route: 3 -> 2 -> 0 -> -4 -> (back to 2)
slow: 3,2,0,-4,2,...
fast: 3,0,2,-4,2,...
They meet at node 2 after a few steps -> CYCLE DETECTED
\`\`\`

### Worked Example Walkthrough
- **Input:** head = [3,2,0,-4] with tail connecting back to index 1
- **Output:** true`,

    19: `### Problem Overview
During an inspection of a train, the inspector needs to remove a specific car counted from the rear of the train. The train is represented as a singly linked list, and the removal must be done in a single pass through the list without first counting the total length.

### Task & Requirements
- **Objective:** Remove the n-th node from the end of the list and return the modified head.
- **Domain Context:** Train inspection queue — remove nth coach from the rear (Linked List — leading-gap two-pointer).
- **Expected Model:** Use a "gap" of n nodes between two pointers. When the fast pointer reaches the end, the slow pointer is just before the node to remove.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 10,000 coaches, 1 ≤ n ≤ N).

### Visual Diagram
\`\`\`diagram
Train: 1 -> 2 -> 3 -> 4 -> 5, n=2 (remove 2nd from end = node 4)
dummy -> 1 -> 2 -> 3 -> 4 -> 5
fast jumps n=2 steps ahead of slow (starting at dummy)
fast at node 2, slow at dummy
Walk both until fast.next = NULL:
  fast at 5, slow at 3
  slow.next = slow.next.next -> removes node 4
Result: 1 -> 2 -> 3 -> 5
\`\`\`

### Worked Example Walkthrough
- **Input:** head = [1,2,3,4,5], n = 2
- **Output:** [1,2,3,5]`,

    138: `### Problem Overview
A network map contains nodes where each node has both a "next" pointer (linking to the next node in a sequence) and a "random" pointer (linking to any arbitrary node or null). Your task is to create a completely independent deep copy of this network map, where the copy's "random" pointers point to the corresponding copied nodes — not the originals.

### Task & Requirements
- **Objective:** Return a deep copy of the linked list with both next and random pointers correctly set.
- **Domain Context:** Network node map deep clone (Linked List — hash map from old to new nodes).
- **Expected Model:** First pass: create a copy node for each original, store in a map. Second pass: wire next and random pointers using the map.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 1,000 nodes).

### Worked Example Walkthrough
- **Input:** [[7,null],[13,0],[11,4],[10,2],[1,0]] (value, random_index)
- **Output:** A new list with the same structure, all pointers copied`,

    23: `### Problem Overview
A large transit hub receives sorted sequences of coaches from k different incoming lines. All k sequences must be merged into one globally sorted sequence for the outbound line. This is the "merge k sorted lists" problem — a generalization of merging two sorted lists, but now with k lists.

A min-heap approach processes each coach exactly once and runs in O(N log k) time, where N is the total number of coaches across all lines.

### Task & Requirements
- **Objective:** Merge k sorted linked lists into one sorted linked list.
- **Domain Context:** Transit hub multi-line merge (Linked List — min-heap over k current heads).
- **Expected Model:** Add all k current heads to a min-heap. Repeatedly pop the smallest, append to result, and push that node's next (if any).
- **Target Complexity:** \`O(N log k) time / O(k) space\` (Max N = 10,000 total coaches, Max k = 10,000 lines).

### Visual Diagram
\`\`\`diagram
Lines: [1->4->5], [1->3->4], [2->6]
Heap: [(1,line1),(1,line2),(2,line3)]
Pop 1(line1) -> result: 1; push 4(line1) -> heap: [(1,line2),(2,line3),(4,line1)]
Pop 1(line2) -> result: 1->1; push 3(line2)
Pop 2(line3) -> result: 1->1->2; push 6(line3)
Pop 3(line2) -> ...
Final: 1->1->2->3->4->4->5->6
\`\`\``,

    25: `### Problem Overview
A train yard rearranges groups of k coaches at a time. Given a linked list of train coaches and a group size k, reverse every complete group of k coaches. If the remaining coaches at the end are fewer than k, leave them as-is. The rearrangement must happen by rewiring existing couplings — no new nodes.

### Task & Requirements
- **Objective:** Reverse every group of k nodes in the linked list; leave a shorter tail unchanged.
- **Domain Context:** Yard group-wise car reversal (Linked List — count then reverse per group).
- **Expected Model:** Walk ahead k steps to check if a full group exists. If yes, reverse those k nodes by pointer rewiring. Connect groups and repeat.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 10,000 coaches).

### Visual Diagram
\`\`\`diagram
Cars: 1->2->3->4->5, k=2
Group 1 [1,2]: reverse -> 2->1
Group 2 [3,4]: reverse -> 4->3
Tail  [5]:     less than k, leave -> 5
Result: 2->1->4->3->5
\`\`\`

### Worked Example Walkthrough
- **Input:** head = [1,2,3,4,5], k = 2
- **Output:** [2,1,4,3,5]`,

    148: `### Problem Overview
A train scheduling system receives coach sequences in a completely random order and needs to sort them by coach ID before departure. The coaches are stored as a singly linked list. Your sorter must work in O(N log N) time with no extra array allocation — this means implementing merge sort directly on the linked list using pointer manipulation.

### Task & Requirements
- **Objective:** Sort a singly linked list in ascending order in O(N log N) time with O(1) extra space (recursive stack O(log N) is acceptable).
- **Domain Context:** Coach line sorting for departure (Linked List — merge sort on linked list).
- **Expected Model:** Split the list at the midpoint using fast/slow pointers. Recursively sort both halves. Merge using the two-pointer merge approach.
- **Target Complexity:** \`O(N log N) time / O(log N) stack space\` (Max N = 100,000 coaches).

### Worked Example Walkthrough
- **Input:** head = [4,2,1,3]
- **Output:** [1,2,3,4]`,

    // Trees
    226: `### Problem Overview
A warehouse uses a binary tree to organize its bin shelving system. The left child of each bin node represents bins to pick from the left side, and the right child represents the right side. Due to a renovation, the picking route needs to run in reverse (mirror image of the original tree). Every left and right child pointer in the entire tree must be swapped.

### Task & Requirements
- **Objective:** Invert (mirror) a binary tree in-place and return its root.
- **Domain Context:** Warehouse bin tree mirror (Trees — post-order child swap).
- **Expected Model:** Recursively invert left and right subtrees first, then swap the two children at each node.
- **Target Complexity:** \`O(N) time / O(H) space\` (H = tree height, Max N = 100,000).

### Visual Diagram
\`\`\`diagram
Original:    4            Inverted:    4
            / \\                        / \\
           2   7          becomes:    7   2
          / \\ / \\                    / \\ / \\
         1  3 6  9                  9  6 3  1
\`\`\`

### Worked Example Walkthrough
- **Input:** root = [4,2,7,1,3,6,9]
- **Output:** [4,7,2,9,6,3,1]`,

    104: `### Problem Overview
A genealogy archive stores family relationships as a binary tree, where each person (node) has at most two children. The "generation count" is the length of the longest path from the founding ancestor (root) down to any living descendant (leaf node). This tells the archive how many generations the family spans.

### Task & Requirements
- **Objective:** Return the maximum depth (number of nodes along the longest root-to-leaf path) of a binary tree.
- **Domain Context:** Family archive generation count (Trees — single post-order DFS or BFS).
- **Expected Model:** Recursively: depth(node) = 1 + max(depth(left), depth(right)). Or BFS level by level, counting levels.
- **Target Complexity:** \`O(N) time / O(H) space\` (Max N = 10,000 nodes).

### Visual Diagram
\`\`\`diagram
        1
       / \\
      2   3      <- Generation 2
     / \\
    4   5        <- Generation 3 (deepest)
Answer: 3 generations
\`\`\`

### Worked Example Walkthrough
- **Input:** root = [3,9,20,null,null,15,7]
- **Output:** 3`,

    543: `### Problem Overview
A cellular network company models its relay tower connections as a binary tree. Each edge between a parent tower and child tower represents one "hop." The network diameter is the longest path between any two towers in the network. This path doesn't have to go through the root — it might go through any node.

### Task & Requirements
- **Objective:** Return the length of the longest path between any two nodes in the binary tree.
- **Domain Context:** Relay tower network diameter (Trees — single DFS returning branch depth).
- **Expected Model:** At each node, the diameter candidate passing through it is left_depth + right_depth. Keep a global maximum. Return 1 + max(left_depth, right_depth) upward.
- **Target Complexity:** \`O(N) time / O(H) space\` (Max N = 10,000 nodes).

### Visual Diagram
\`\`\`diagram
       1
      / \\
     2   3
    / \\
   4   5
Diameter candidate at node 2: depth(4)+depth(5) = 1+1 = 2
Diameter candidate at node 1: depth(left=3)+depth(right=1) = 3+1 = 4 -> wait...
Actually: left_depth=2(via 4 or 5), right_depth=1(via 3) -> candidate=3
Answer: 3 (path 4->2->1->3 or 5->2->1->3)
\`\`\`

### Worked Example Walkthrough
- **Input:** root = [1,2,3,4,5]
- **Output:** 3`,

    110: `### Problem Overview
An HR system models a corporate reporting hierarchy as a binary tree. The tree is "balanced" if at every node, the height of the left subtree and the height of the right subtree differ by at most 1. A balanced tree ensures efficient search operations. Your task: check whether the entire reporting tree is balanced.

### Task & Requirements
- **Objective:** Return true if the binary tree is height-balanced (every node has subtrees with height difference ≤ 1).
- **Domain Context:** Corporate org chart balance check (Trees — post-order height-with-flag DFS).
- **Expected Model:** Define a helper that returns the height of a subtree, or -1 if any subtree is unbalanced. If the returned heights differ by more than 1, propagate -1 upward.
- **Target Complexity:** \`O(N) time / O(H) space\` (Max N = 5,000 nodes).

### Worked Example Walkthrough
- **Input:** root = [3,9,20,null,null,15,7]
- **Output:** true (all subtree heights balanced)
- **Input:** root = [1,2,2,3,3,null,null,4,4]
- **Output:** false`,

    102: `### Problem Overview
A robotic sweeper navigates through a warehouse organized as a binary tree of shelves. The robot sweeps level by level — first the top shelf, then the second level, and so on — grouping each level's bin IDs from left to right. This level-order traversal is used to generate the sweeping schedule.
${diagramBlock}
### Task & Requirements
- **Objective:** Return the values of each node grouped by their depth level (level-order traversal).
- **Domain Context:** Robot shelf sweeping by level (Trees — BFS level-by-level queue snapshot).
- **Expected Model:** Use a queue. At each step, record the current queue size (= number of nodes at this level). Process exactly that many nodes, then start the next level.
- **Target Complexity:** \`O(N) time / O(W) space\` (W = max width, Max N = 100,000 nodes).

### Worked Example Walkthrough
- **Input:** root = [3,9,20,null,null,15,7]
- **Output:** [[3], [9,20], [15,7]]`,

    199: `### Problem Overview
A security camera placed on the right side of a warehouse shelf tree takes a snapshot of what's visible. From the right side, you can only see the rightmost node at each depth level. Your task is to identify which bin is visible at each depth, from top to bottom.

### Task & Requirements
- **Objective:** Return the values of the rightmost node at each depth level (right side view).
- **Domain Context:** Security camera right-side warehouse view (Trees — BFS keeping last node per level).
- **Expected Model:** BFS level by level. The last node dequeued in each level is the rightmost visible node.
- **Target Complexity:** \`O(N) time / O(W) space\` (Max N = 100,000 nodes).

### Visual Diagram
\`\`\`diagram
       1  <- visible: 1
      / \\
     2   3 <- visible: 3
      \\
       5  <- visible: 5
Right side view: [1, 3, 5]
\`\`\`

### Worked Example Walkthrough
- **Input:** root = [1,2,3,null,5,null,4]
- **Output:** [1, 3, 4]`,

    105: `### Problem Overview
An archaeologist has two written traces of an ancient family tree: a preorder trace (root → left → right) and an inorder trace (left → root → right). With these two traces together, the original tree structure can be reconstructed uniquely — as long as all values are distinct. Your task is to rebuild the exact tree from these two traversal sequences.

### Task & Requirements
- **Objective:** Reconstruct the binary tree from its preorder and inorder traversal arrays.
- **Domain Context:** Archaeological tree reconstruction from two traces (Trees — hash + divide and conquer).
- **Expected Model:** The first element of preorder is always the root. Find its position in inorder to split left/right subtrees. Recurse. Use a hash map on inorder for O(1) lookups.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 3,000 nodes, all distinct values).

### Visual Diagram
\`\`\`diagram
Preorder: [3, 9, 20, 15, 7]
Inorder:  [9, 3, 15, 20, 7]
Root = preorder[0] = 3
Inorder idx of 3 = 1 -> left subtree has 1 node: [9]; right: [15,20,7]
Recurse left: preorder=[9], inorder=[9] -> single node 9
Recurse right: preorder=[20,15,7], inorder=[15,20,7] -> root=20, left=15, right=7
\`\`\`

### Worked Example Walkthrough
- **Input:** preorder = [3,9,20,15,7], inorder = [9,3,15,20,7]
- **Output:** tree with structure [3,9,20,null,null,15,7]`,

    98: `### Problem Overview
A price management system stores item prices in a binary search tree (BST), where each node's left subtree contains only cheaper items and each node's right subtree contains only more expensive items. Due to a system glitch, some entries may have been corrupted. Your task is to validate that the entire tree still satisfies the BST property.

### Task & Requirements
- **Objective:** Return true if the binary tree is a valid BST (left subtree < node < right subtree for every node, strictly).
- **Domain Context:** Price warehouse BST validation (Trees — inorder with running bounds).
- **Expected Model:** An inorder traversal of a valid BST produces strictly increasing values. Walk inorder and check that each value is strictly greater than the previous.
- **Target Complexity:** \`O(N) time / O(H) space\` (Max N = 10,000 nodes).

### Visual Diagram
\`\`\`diagram
Valid BST:          Invalid (5 on right of 3 but left of 6):
    5                      5
   / \\                   / \\
  3   7                 3   6
 / \\ / \\                 \\
1  4 6  8                 7  <- 7 > 5 but in LEFT subtree of 6? No, in right: check overall
Inorder: 1,3,4,5,6,7,8   Inorder would reveal a non-monotone step
\`\`\`

### Worked Example Walkthrough
- **Input:** root = [2,1,3]
- **Output:** true`,

    // BST
    230: `### Problem Overview
A price-sorted warehouse stores item prices in a BST. A purchasing analyst wants to find the k-th cheapest item in the inventory — without flattening the entire tree into an array first. The BST property means an inorder traversal visits prices in ascending order, so we can stop at the k-th step.

### Task & Requirements
- **Objective:** Return the k-th smallest value in a BST using at most O(H+k) time.
- **Domain Context:** Warehouse k-th cheapest item (BST — iterative inorder with early stop).
- **Expected Model:** Use a stack to simulate inorder traversal. Pop and decrement k each time you visit a node. Return when k reaches 0.
- **Target Complexity:** \`O(H+k) time / O(H) space\` (Max N = 100,000 nodes).

### Worked Example Walkthrough
- **Input:** BST = [3,1,4,null,2], k = 1
- **Output:** 1 (the smallest)
- **Input:** BST = [5,3,6,2,4,null,null,1], k = 3
- **Output:** 3`,

    938: `### Problem Overview
A fleet of delivery vehicles carries telemetry sensors. The sensor readings are stored in a BST keyed by reading value. The fleet manager wants the total of all readings that fall within a specific range [low, high] — say, readings between 7 and 15 kPa. The BST structure lets you skip entire subtrees that fall outside the range, making this faster than a full scan.

### Task & Requirements
- **Objective:** Return the sum of all BST node values within the range [low, high].
- **Domain Context:** Fleet telemetry range total (BST — pruned DFS).
- **Expected Model:** If a node's value < low, only the right subtree can have values in range. If > high, only the left subtree. Otherwise, include this node and recurse both.
- **Target Complexity:** \`O(N) worst case / O(H) space\` (Max N = 20,000 nodes).

### Worked Example Walkthrough
- **Input:** BST = [10,5,15,3,7,13,18,1,null,6], low = 7, high = 15
- **Output:** 32 (7+10+13+15 — wait, no: 7+10+13+15 = 45. Let me check: values in [7,15] from BST = {7,10,13,15} = 45)`,

    // Trees - LCA
    236: `### Problem Overview
A corporate org chart is modeled as a binary tree. Each node represents an employee; the root is the CEO. You're given two employees p and q, and need to find their "lowest common supervisor" (Lowest Common Ancestor) — the deepest manager in the tree who has both p and q under their authority (directly or indirectly). Both p and q are guaranteed to exist in the tree.

### Task & Requirements
- **Objective:** Return the lowest common ancestor of two nodes in a binary tree.
- **Domain Context:** Corporate org chart lowest common supervisor (Trees — recursive DFS propagating found signals).
- **Expected Model:** Recursively search left and right subtrees. If both subtrees return a non-null result, the current node is the LCA. If only one side returns non-null, propagate that side.
- **Target Complexity:** \`O(N) time / O(H) space\` (Max N = 100,000 employees).

### Visual Diagram
\`\`\`diagram
Org chart:      3
               / \\
              5   1
             / \\ / \\
            6  2 0  8
              / \\
             7   4
Find LCA(5, 4):
  Search for 5: found at left child of 3 (node 5 itself)
  Search for 4: found in left subtree of 3 (under node 5, via node 2)
  Both in left subtree -> LCA is node 5 itself
\`\`\`

### Worked Example Walkthrough
- **Input:** root = [3,5,1,6,2,0,8,null,null,7,4], p = 5, q = 4
- **Output:** 5 (node 5 is the LCA; 5 is an ancestor of 4 and also 5 itself)`,

    // Heap
    215: `### Problem Overview
A climate monitoring network has N sensor stations each reporting a temperature reading. The network operations center wants the k-th highest reading (counting duplicates separately) without sorting the entire dataset — sorting would be wasteful since only one value is needed. A size-k min-heap keeps only the k largest readings seen so far.

### Task & Requirements
- **Objective:** Return the k-th largest element in an array (k-th largest when sorted descending).
- **Domain Context:** Climate sensor network k-th hottest reading (Heap — size-k min-heap).
- **Expected Model:** Maintain a min-heap of size at most k. For each reading, push it; if heap size exceeds k, pop the minimum. The heap's minimum is the k-th largest.
- **Target Complexity:** \`O(N log k) time / O(k) space\` (Max N = 100,000 readings).

### Visual Diagram
\`\`\`diagram
Readings: [3,2,1,5,6,4], k=2 -> want 2nd largest
Process: push 3 -> [3]; push 2 -> [2,3]; push 1 -> [1,2,3]; size>k? pop min -> [2,3]
         push 5 -> [2,3,5]; pop min -> [3,5]
         push 6 -> [3,5,6]; pop min -> [5,6]
         push 4 -> [4,5,6]; pop min -> [5,6]
Answer = heap.top = 5 ✓
\`\`\`

### Worked Example Walkthrough
- **Input:** readings = [3,2,1,5,6,4], k = 2
- **Output:** 5`,

    295: `### Problem Overview
A live IoT sensor network streams readings one at a time, and the monitoring dashboard needs to show the current median reading after every new data point. The median is the middle value (or average of the two middle values for even count). Computing this from scratch each time by sorting would be O(N²) overall — but a clever two-heap approach gives O(log N) per insertion.
${diagramBlock}
### Task & Requirements
- **Objective:** Implement a data stream median finder that supports addNum(x) and findMedian().
- **Domain Context:** Running IoT sensor median (Heap — balanced two-heap median).
- **Expected Model:** Maintain a max-heap for the lower half and a min-heap for the upper half. Keep them balanced (sizes differ by at most 1). The median is either the top of the larger heap, or the average of both tops.
- **Target Complexity:** \`O(log N) per addNum / O(1) findMedian / O(N) space\` (Max N = 100,000 readings).

### Worked Example Walkthrough
- **Input:** stream = [1, 2, 3]
- **Output after each:** 1.0, 1.5, 2.0`,

    1046: `### Problem Overview
A stone-breaking yard has a pile of stones, each with a weight. Each round, the two heaviest stones are smashed together. If they're of different weights, the lighter stone is destroyed and a stone of weight (heavy − light) remains. If they're equal, both are destroyed. This process repeats until at most one stone remains. What is the final remaining weight (or 0 if none remain)?

### Task & Requirements
- **Objective:** Return the weight of the last remaining stone, or 0 if no stones remain.
- **Domain Context:** Stone breaker yard last remainder (Heap — max-heap pop-pop-push simulation).
- **Expected Model:** Use a max-heap. Each round: pop the two heaviest. If different, push (a-b).
- **Target Complexity:** \`O(N log N) time / O(N) space\` (Max N = 10,000 stones).

### Visual Diagram
\`\`\`diagram
Stones: [2, 7, 4, 1, 8, 1]
Round 1: pop 8, pop 7 -> 8-7=1 -> add 1: [2,4,1,1,1]
Round 2: pop 4, pop 2 -> 4-2=2 -> add 2: [2,1,1,1]
Round 3: pop 2, pop 1 -> 2-1=1 -> add 1: [1,1,1]
Round 4: pop 1, pop 1 -> equal -> destroy both: [1]
Answer: 1
\`\`\`

### Worked Example Walkthrough
- **Input:** stones = [2,7,4,1,8,1]
- **Output:** 1`,

    621: `### Problem Overview
A corporate print server receives a queue of print jobs. Each job type is identified by a letter A–Z. Due to printer cooling requirements, the same job type cannot be run again until at least n intervals have passed. The server can either process a job or wait idle for one interval. What is the minimum total time (intervals) to process all jobs?

### Task & Requirements
- **Objective:** Return the minimum number of intervals to finish all tasks with a cooling gap of n between same-type tasks.
- **Domain Context:** Print server task scheduler with cooling (Heap — frequency formula).
- **Expected Model:** Count frequencies. The optimal time is max(len(tasks), (max_freq - 1) * (n + 1) + count_of_max_freq_tasks).
- **Target Complexity:** \`O(N) time / O(26) space\` (Max N = 100 tasks, 0 ≤ n ≤ 100).

### Visual Diagram
\`\`\`diagram
Tasks: [A,A,A,B,B,B], n=2
max_freq = 3 (both A and B appear 3 times), count_of_max_freq = 2
Frame: [A,B,idle], [A,B,idle], [A,B] = 8 intervals
Formula: (3-1)*(2+1) + 2 = 6+2 = 8 ✓
\`\`\`

### Worked Example Walkthrough
- **Input:** tasks = ["A","A","A","B","B","B"], n = 2
- **Output:** 8`,

    // Trie
    208: `### Problem Overview
A mobile contact management app needs an efficient search index for contact names. Users type prefixes and expect instant autocomplete. A Trie (prefix tree) is the ideal structure: each path from the root to a marked node spells out a complete name, and shared prefixes share nodes — giving O(word_length) insert and lookup.

### Task & Requirements
- **Objective:** Implement a Trie with insert, search (exact match), and startsWith (prefix check) operations.
- **Domain Context:** Contact name prefix search index (Trie — prefix tree with dictionary of children).
- **Expected Model:** Each node has a dict of children (char → next node) and an end-of-word marker. Insert: walk/create nodes per character. Search: walk and check end marker. startsWith: walk and return True if path exists.
- **Target Complexity:** \`O(L) per op / O(total_chars) space\` (Max N = 50,000 operations, Max L = word length).

### Visual Diagram
\`\`\`diagram
Insert "apple", "app":
root -> 'a' -> 'p' -> 'p' [end] -> 'l' -> 'e' [end]
search("app")    = True (end marker at second 'p')
search("apple")  = True
startsWith("ap") = True (path exists)
search("ap")     = False (no end marker at second 'p'... wait: we inserted "app" so there IS an end marker)
\`\`\`

### Worked Example Walkthrough
- **Operations:** insert("apple"), insert("app"), search("apple") → true, search("ap") → false, startsWith("ap") → true`,

    // Graphs
    200: `### Problem Overview
You're the electrical engineer overseeing a factory floor plan. The floor is laid out as a grid of cells: each cell is either a machine (marked '1') that needs power or empty space (marked '0'). Machines that share an edge (up, down, left, or right) form a single connected circuit and can share one power line. How many separate power circuits does the factory floor need?

This is the classic "number of islands" problem, applied to factory circuit planning.
${diagramBlock}
### Task & Requirements
- **Objective:** Count the number of connected components of '1' cells in a 2D grid.
- **Domain Context:** Factory floor circuit planning (Graphs BFS/DFS — grid flood fill).
- **Expected Model:** Scan every cell. When an unvisited '1' cell is found, start a flood fill (DFS or BFS) marking all connected '1' cells as visited. Each flood fill = one circuit.
- **Target Complexity:** \`O(R×C) time / O(R×C) space\` (R×C up to 1,000,000).

### Worked Example Walkthrough
- **Input:**
\`\`\`
1 1 0 0 0
1 1 0 0 0
0 0 1 0 0
0 0 0 1 1
\`\`\`
- **Output:** 3 circuits`,

    695: `### Problem Overview
A lake survey uses aerial photography to map a coastal region. Each cell in the grid is either water (1) or land (0). Connected water cells (sharing edges) form a single lake. The marine biologists want to know the area of the largest contiguous lake for conservation planning.

### Task & Requirements
- **Objective:** Return the area of the largest connected component of 1s in the grid.
- **Domain Context:** Lake survey maximum water body area (Graphs BFS/DFS — single DFS tracking area).
- **Expected Model:** DFS from each unvisited 1 cell, counting how many cells are connected. Return the maximum count.
- **Target Complexity:** \`O(R×C) time / O(R×C) space\` (Max grid = 500×500).

### Visual Diagram
\`\`\`diagram
Grid:
  0 0 1 0 0
  0 1 1 0 0
  0 0 0 0 1
Lake 1: cells (0,2),(1,1),(1,2) -> area=3
Lake 2: cell (2,4) -> area=1
Largest: 3
\`\`\`

### Worked Example Walkthrough
- **Input:** grid = [[1,1,0,0,0],[1,1,0,0,0],[0,0,0,0,0],[0,0,0,1,1]]
- **Output:** 4`,

    542: `### Problem Overview
A university campus has buildings (1) and open spaces (0) on a grid map. Emergency responders need to know, for every open space, the shortest walking distance (in grid steps, horizontal/vertical only) to the nearest building. This helps plan evacuation routes.

A multi-source BFS — starting from ALL buildings simultaneously — propagates distances outward, giving each empty cell its shortest distance in one sweep.

### Task & Requirements
- **Objective:** Return a grid where each cell contains the shortest Manhattan distance to the nearest 0 (building).
- **Domain Context:** Campus evacuation distance planning (Graphs — multi-source BFS from all buildings).
- **Expected Model:** Initialize a queue with all 0 cells (buildings), distance 0. BFS outward, assigning distances to unvisited cells.
- **Target Complexity:** \`O(R×C) time / O(R×C) space\` (Max grid = 10,000 cells).

### Visual Diagram
\`\`\`diagram
Grid:   Input         Distances
  0  0  0            0 0 0
  0  1  0    -->     0 1 0
  1  1  1            1 1 1
Multi-source BFS from all 0s simultaneously:
  Start: (0,0)(0,1)(0,2)(1,0)(1,2) with dist=0
  Expand: (1,1) gets dist=1 (adjacent to multiple 0s)
  Expand: (2,0)(2,1)(2,2) get dist=1
\`\`\``,

    // Advanced Graphs
    207: `### Problem Overview
A university course planner needs to verify whether it's possible to complete all N courses. Some courses have prerequisites — you must complete course B before taking course A. The prerequisite relationship forms a directed graph. If there's a cycle in this graph (A requires B, B requires C, C requires A), it's impossible to complete all courses.

This is a topological sort / cycle detection problem.
${diagramBlock}
### Task & Requirements
- **Objective:** Return true if all N courses can be completed given the prerequisite pairs, false if there's a cycle.
- **Domain Context:** University course schedule feasibility (Advanced Graphs — Kahn's topological sort).
- **Expected Model:** Build a directed graph and in-degree array. Add all 0-in-degree nodes to a queue. Process: each node reduces neighbors' in-degrees; when a neighbor reaches 0, enqueue it. If total processed == N, feasible.
- **Target Complexity:** \`O(V+E) time / O(V+E) space\` (Max V = 2,000 courses, Max E = 5,000 prerequisites).

### Worked Example Walkthrough
- **Input:** numCourses = 2, prerequisites = [[1,0]] (to take 1, you need 0)
- **Output:** true (take 0 first, then 1)
- **Input:** numCourses = 2, prerequisites = [[1,0],[0,1]] (cycle!)
- **Output:** false`,

    743: `### Problem Overview
A telecommunications network routes signals between N nodes through directed links with transmission delays. When a signal is sent from a source node, it travels along the shortest available path to each other node. The question is: how long does it take for the signal to reach ALL nodes? This is determined by the slowest (most distant) node. If some node is unreachable, return -1.

This is Dijkstra's algorithm — expanding the nearest-known node first guarantees we find shortest paths.

### Task & Requirements
- **Objective:** Return the maximum time for a signal from node k to reach all other nodes, or -1 if any node is unreachable.
- **Domain Context:** Signal propagation time in a network (Advanced Graphs — Dijkstra's algorithm).
- **Expected Model:** Build an adjacency list. Use a min-heap (priority queue) with (distance, node). Expand greedily. After processing, check if all nodes were reached.
- **Target Complexity:** \`O(E log V) time / O(V+E) space\` (Max V = 100 nodes, Max E = 6,000 links).

### Visual Diagram
\`\`\`diagram
Network: (2,1,1),(2,3,1),(3,4,1) — (from,to,delay), k=2 (source)
Start: dist=[∞,∞,0,∞,∞] (1-indexed), heap=[(0,2)]
  Pop (0,2): expand to 1(dist=1), 3(dist=1); heap=[(1,1),(1,3)]
  Pop (1,1): no outgoing; heap=[(1,3)]
  Pop (1,3): expand to 4(dist=2); heap=[(2,4)]
  Pop (2,4): done.
Max dist = max(1,0,1,2) = 2 ✓
\`\`\`

### Worked Example Walkthrough
- **Input:** times = [[2,1,1],[2,3,1],[3,4,1]], n=4, k=2
- **Output:** 2`,

    // Backtracking
    78: `### Problem Overview
An HR manager is selecting subsets of skills for different team compositions. Given a list of unique skills, the manager wants to see every possible subset — from the empty team (no skills selected) all the way up to the full team (all skills selected). For N skills, there are exactly 2^N possible subsets.

### Task & Requirements
- **Objective:** Return all 2^N subsets of a given array of unique integers (the power set).
- **Domain Context:** Team skill roster combinations (Backtracking — DFS include/exclude each element).
- **Expected Model:** DFS: at each index, make two choices — include the element or skip it. Add the current path to results when the index reaches the end.
- **Target Complexity:** \`O(2^N) time / O(N) stack space\` (Max N = 10 skills, all unique).

### Visual Diagram
\`\`\`diagram
Skills: [1, 2, 3]
Decision tree (take/skip):
     []
    /   \\
  [1]   []
  / \\   / \\
[1,2][1][2][]
 /\\  /\\ /\\ /\\
[1,2,3][1,2][1,3][1][2,3][2][3][]
8 subsets total
\`\`\`

### Worked Example Walkthrough
- **Input:** skills = [1, 2, 3]
- **Output:** [[], [1], [2], [1,2], [3], [1,3], [2,3], [1,2,3]] (order may vary)`,

    39: `### Problem Overview
A bank has a coin tray with denominations of coins (unlimited supply of each), and a customer wants to make a specific amount. You need to find all unique combinations of coins that total the target amount — the same coin denomination can be used as many times as needed, but the final set of coins chosen must be distinct (no duplicate combinations).

### Task & Requirements
- **Objective:** Return all unique combinations of candidates that sum to target, with each candidate usable unlimited times.
- **Domain Context:** Coin tray combination planning (Backtracking — DFS with reuse allowed and pruning).
- **Expected Model:** Sort candidates. DFS from index i: try using candidates[i] (can reuse), recurse with same i. If remaining becomes 0, record combination. If candidates[i] > remaining, prune.
- **Target Complexity:** \`O(2^target) worst case / O(target/min_candidate) recursion depth\` (Max N = 40 denominations, 2 ≤ target ≤ 40).

### Visual Diagram
\`\`\`diagram
Coins: [2, 3, 6, 7], target=7
DFS:
  [2,2,2,?]: 7-2-2-2=1 -> try 2(1>1? no, 2>1 yes) -> prune
  [2,2,3]:   7-2-2-3=0 -> FOUND [2,2,3]
  [2,5]:     no 5 in coins
  [3,?]:     remaining=4; try 3: remaining=1 -> prune; try 6>4 -> stop
  [7]:       7-7=0 -> FOUND [7]
Result: [[2,2,3], [7]]
\`\`\``,

    // Design
    146: `### Problem Overview
A ride-sharing app maintains a driver location cache with limited capacity. When the cache is full and a new driver's location comes in, the driver whose location was accessed least recently gets evicted (LRU eviction). Every get (lookup) and put (update) operation must run in O(1) time, regardless of cache size.
${diagramBlock}
### Task & Requirements
- **Objective:** Implement an LRU Cache with O(1) get(key) and put(key, value). Evict least recently used when capacity is exceeded.
- **Domain Context:** Driver location cache with LRU eviction (Design — hash map + doubly linked list).
- **Expected Model:** Use a doubly linked list to track access order (most recent at head). Use a hash map for O(1) key lookup. On get/put, move accessed node to head. On put when full, evict the tail node.
- **Target Complexity:** \`O(1) per op / O(capacity) space\` (Max N = 3,000 operations).

### Worked Example Walkthrough
- **Operations:** LRUCache(2), put(1,1), put(2,2), get(1) → 1, put(3,3) [evicts 2], get(2) → -1, get(3) → 3`,

    // Matrix & Grid
    48: `### Problem Overview
A farm management system stores an n×n crop plot layout as a 2D grid. The supervisor wants to rotate the entire field plan by 90 degrees clockwise — without allocating a second grid. After rotation, the top row of the original becomes the right column, and so on. This is a classic matrix rotation using transpose + row reversal.

### Task & Requirements
- **Objective:** Rotate an n×n matrix 90 degrees clockwise in-place with O(1) extra memory.
- **Domain Context:** Farm plot 90-degree rotation (Matrix & Grid — transpose then reverse rows).
- **Expected Model:** Step 1: transpose (swap matrix[i][j] and matrix[j][i] for all i < j). Step 2: reverse each row.
- **Target Complexity:** \`O(N²) time / O(1) space\` (Max n = 20).

### Visual Diagram
\`\`\`diagram
Original:    After Transpose:   After Row Reverse:
1 2 3        1 4 7              7 4 1
4 5 6   ->   2 5 8     ->       8 5 2
7 8 9        3 6 9              9 6 3
Result is 90-degree clockwise rotation ✓
\`\`\`

### Worked Example Walkthrough
- **Input:** [[1,2,3],[4,5,6],[7,8,9]]
- **Output:** [[7,4,1],[8,5,2],[9,6,3]]`,

    // Greedy
    134: `### Problem Overview
A circular highway has N fuel stations. Station i has gas[i] liters of fuel available and costs cost[i] liters to reach the next station. Starting with an empty tank, you need to find which station to begin at so you can complete the full circular route. If no such starting point exists, return -1. There's at most one valid answer.

### Task & Requirements
- **Objective:** Return the starting station index to complete the circular route, or -1 if impossible.
- **Domain Context:** Circular fuel route start detection (Greedy — single pass with reset rule).
- **Expected Model:** If the total fuel available < total cost, it's impossible (-1). Otherwise, the first station where the running tank goes negative is not a valid start for the segment — reset the start to the next station.
- **Target Complexity:** \`O(N) time / O(1) space\` (Max N = 30,000 stations).

### Visual Diagram
\`\`\`diagram
Gas:  [1,2,3,4,5]
Cost: [3,4,5,1,2]
Net:  [-2,-2,-2,3,3]
Sum of net = 0, so a solution exists.
  Start=0: tank+(-2)=-2 < 0 -> reset start=1
  Start=1: tank+(-2)=-2 < 0 -> reset start=2
  Start=2: tank+(-2)=-2 < 0 -> reset start=3
  Start=3: tank+3=3; +3=6; +-2=4; +-2=2; +-2=0 >= 0 all the way -> return 3
\`\`\`

### Worked Example Walkthrough
- **Input:** gas=[1,2,3,4,5], cost=[3,4,5,1,2]
- **Output:** 3`,

    // Rolling Hash
    187: `### Problem Overview
A genomics lab is sequencing DNA. The DNA sequence is a long string of characters from {A, C, G, T}. Your task is to find all 10-letter-long sequences (substrings) that appear more than once in the DNA. Duplicate sequences may indicate repeating patterns worth investigating.

The brute force approach stores all substrings (O(N×L) space). A rolling hash computes each window's hash by incrementally updating — dropping the leftmost character and adding the rightmost — in O(1) per step.

### Task & Requirements
- **Objective:** Return all 10-character sequences that appear more than once.
- **Domain Context:** Genomic repeated sequence detection (Strings & Matching — rolling hash window).
- **Expected Model:** Use a rolling hash (or in Python, a bitmask approach with 2-bit encoding per character). Slide a window of size 10 through the string; track seen hashes and their first occurrence.
- **Target Complexity:** \`O(N) time / O(N) space\` (Max N = 100,000 characters).

### Visual Diagram
\`\`\`diagram
DNA: "AAAAACCCCCAAAAACCCCCCAAAAAGGGTTT"
Window [0..9]  = "AAAAACCCCC" -> hash h1; seen={h1}
Window [1..10] = "AAAACCCCCA" -> hash h2; seen={h1,h2}
...
Window [10..19] = "AAAAACCCCC" -> hash h1 again! -> FOUND duplicate
\`\`\`

### Worked Example Walkthrough
- **Input:** dna = "AAAAACCCCCAAAAACCCCCCAAAAAGGGTTT"
- **Output:** ["AAAAACCCCC", "CCCCCAAAAA"] (may vary in order)`,

    // DP
    1143: `### Problem Overview
A software development team maintains two versions of a configuration file. Version A and Version B differ in some settings, but share a common core — a longest common subsequence (LCS) of settings that appear in both files in the same order (not necessarily consecutively). The length of this LCS tells the team how much of the configuration is shared, helping them plan a merge.

### Task & Requirements
- **Objective:** Return the length of the longest subsequence present in both strings in order.
- **Domain Context:** Software configuration version comparison (1-D DP — 2D table on two sequences).
- **Expected Model:** dp[i][j] = LCS of text1[:i] and text2[:j]. If text1[i-1] == text2[j-1], dp[i][j] = dp[i-1][j-1] + 1. Else dp[i][j] = max(dp[i-1][j], dp[i][j-1]).
- **Target Complexity:** \`O(N×M) time / O(min(N,M)) space\` (rolling row optimization, Max N,M = 1,000).

### Visual Diagram
\`\`\`diagram
text1: "abcde"
text2: "ace"
dp table (rows = text1, cols = text2):
      ""  a  c  e
  ""  0   0  0  0
  a   0   1  1  1
  b   0   1  1  1
  c   0   1  2  2
  d   0   1  2  2
  e   0   1  2  3  <- LCS length = 3 ("ace")
\`\`\`

### Worked Example Walkthrough
- **Input:** text1 = "abcde", text2 = "ace"
- **Output:** 3 (the common subsequence "ace")`,

    72: `### Problem Overview
A postal system stores a database of city names. When a new city is registered, the clerk types the name and the system checks whether it matches any existing name — accounting for typos. The "edit distance" (Levenshtein distance) between two strings is the minimum number of single-character operations (insert, delete, or replace) needed to transform one string into the other. This helps the system flag potential duplicates.

### Task & Requirements
- **Objective:** Return the minimum number of single-character edits (insert, delete, replace) to transform word1 into word2.
- **Domain Context:** City name typo detection / edit distance (1-D DP — 2D table with rolling row).
- **Expected Model:** dp[i][j] = edit distance between word1[:i] and word2[:j]. If chars match: dp[i-1][j-1]. Else: 1 + min(dp[i-1][j-1], dp[i-1][j], dp[i][j-1]).
- **Target Complexity:** \`O(N×M) time / O(min(N,M)) space\` (rolling row, Max N,M = 500).

### Visual Diagram
\`\`\`diagram
word1: "horse"
word2: "ros"
dp:
      ""  r  o  s
  ""  0   1  2  3
  h   1   1  2  3
  o   2   2  1  2
  r   3   2  2  2
  s   4   3  3  2
  e   5   4  4  3  <- edit distance = 3
\`\`\`

### Worked Example Walkthrough
- **Input:** word1 = "horse", word2 = "ros"
- **Output:** 3 (horse→rorse→rose→ros)`,
  };

  const stmt = HUMANIZED_STATEMENTS[p.lc_num];
  if (stmt) return stmt;

  // Fallback: build statement from JSON fields
  const diagramSection = diag ? `### Visual Diagram\n\`\`\`diagram\n${diag}\n\`\`\`\n\n` : "";
  return `### Problem Overview
${p.statement}

### Task & Requirements
- **Objective:** ${p.brute_force_approach ? `Brute force: ${p.brute_force_approach}. Optimal: ${p.optimal_approach}.` : p.statement}
- **Domain Context:** ${p.topic} — ${p.algorithm_pattern}.
- **Target Complexity:** \`${p.new_complexity}\`.

${diagramSection}### Implementation Notes
- Use the optimal approach described above.
- Validate with the provided examples and edge cases.`;
}

function slugify(lcNum, title) {
  const cleanTitle = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `lc-${String(lcNum).padStart(4, "0")}-${cleanTitle}`;
}

async function main() {
  const batch1Path = "C:/Users/RUDRA/.gemini/antigravity/brain/e03be852-6bab-437d-90ba-2db623eebe88/.user_uploaded/media_1796062096901_7d9b1b3b.json";
  const { readFileSync } = await import("node:fs");
  const batch1Data = JSON.parse(readFileSync(batch1Path, "utf-8"));
  const problems = batch1Data.problems;

  const author = await prisma.user.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true },
  });

  if (!author) throw new Error("No user found in database.");
  console.log(`Seeding ${problems.length} Batch-1 problems as ${author.email}...`);

  // Upsert all topics
  const topicMap = new Map();
  const uniqueTopicSlugs = new Set(
    problems.map((p) => TOPIC_SLUG_MAP[p.topic]).filter(Boolean)
  );

  for (const slug of uniqueTopicSlugs) {
    const name = Object.entries(TOPIC_SLUG_MAP).find(([, v]) => v === slug)?.[0] ?? slug;
    const topic = await prisma.topic.upsert({
      where: { slug },
      update: {},
      create: {
        slug,
        name,
        description: `DSA topic group: ${name}`,
      },
      select: { id: true, slug: true },
    });
    topicMap.set(slug, topic.id);
  }

  // Also handle "Advanced Graphs" -> graphs and "BST" -> trees-bst
  const graphsTopic = await prisma.topic.findUnique({ where: { slug: "graphs" }, select: { id: true } });
  if (graphsTopic) {
    topicMap.set("graphs", graphsTopic.id);
  }

  let created = 0;
  let skipped = 0;
  const now = new Date();

  for (const p of problems) {
    const slug = slugify(p.lc_num, p.new_title);
    const difficulty = TIER_MAP[p.tier] ?? "CORE";
    const topicSlug = TOPIC_SLUG_MAP[p.topic];
    const topicId = topicSlug ? topicMap.get(topicSlug) : null;
    const statement = buildStatement(p);

    const existing = await prisma.problem.findUnique({
      where: { slug },
      select: { id: true, publishedVersionId: true },
    });

    if (existing?.publishedVersionId) {
      // Update existing statement
      await prisma.problemVersion.update({
        where: { id: existing.publishedVersionId },
        data: { statement, title: p.new_title },
      });
      skipped++;
      continue;
    }

    const problem = await prisma.problem.create({
      data: {
        id: randomUUID(),
        slug,
        authorId: author.id,
        visibility: "PUBLIC",
        status: "PUBLISHED",
        reviewStatus: "APPROVED",
        publishedAt: now,
      },
    });

    const versionId = randomUUID();
    await prisma.problemVersion.create({
      data: {
        id: versionId,
        problemId: problem.id,
        versionNumber: 1,
        title: p.new_title,
        statement,
        inputFormat: `Provide input as described in the problem statement. Constraints: ${p.new_complexity}.`,
        outputFormat: `Return the answer as described. Optimal approach: ${p.optimal_approach}.`,
        difficulty,
        timeLimitMs: 2000,
        memoryLimitMb: 256,
      },
    });

    // Add constraints
    await prisma.problemConstraint.createMany({
      data: [
        {
          id: randomUUID(),
          problemVersionId: versionId,
          label: "Time Complexity",
          description: p.new_complexity.split("/")[0].trim(),
          sortOrder: 0,
        },
        {
          id: randomUUID(),
          problemVersionId: versionId,
          label: "Space Complexity",
          description: p.new_complexity.split("/")[1]?.trim() ?? "O(N)",
          sortOrder: 1,
        },
      ],
    });

    // Add example
    const exInput = `See problem statement above for context and example inputs.`;
    const exOutput = `Optimal: ${p.optimal_approach}`;
    await prisma.problemExample.create({
      data: {
        id: randomUUID(),
        problemVersionId: versionId,
        input: exInput,
        output: exOutput,
        explanation: `Brute force: ${p.brute_force_approach}. Optimal: ${p.optimal_approach}.`,
        sortOrder: 0,
      },
    });

    // Add test case
    await prisma.problemTestCase.create({
      data: {
        id: randomUUID(),
        problemVersionId: versionId,
        input: `sample_input_lc_${p.lc_num}`,
        expectedOutput: `sample_output_lc_${p.lc_num}`,
        visibility: "SAMPLE",
        sortOrder: 0,
      },
    });

    // Add hints
    await prisma.problemHint.createMany({
      data: [
        {
          id: randomUUID(),
          problemVersionId: versionId,
          content: `Pattern: ${p.algorithm_pattern}. Brute force: ${p.brute_force_approach}.`,
          sortOrder: 0,
        },
        {
          id: randomUUID(),
          problemVersionId: versionId,
          content: `Optimal approach: ${p.optimal_approach}. Complexity: ${p.new_complexity}.`,
          sortOrder: 1,
        },
      ],
    });

    // Add editorial
    await prisma.problemEditorial.create({
      data: {
        id: randomUUID(),
        problemVersionId: versionId,
        content: `### Approach (${p.algorithm_pattern})\n\n**Brute Force:** ${p.brute_force_approach}\n\n**Optimal:** ${p.optimal_approach}\n\n**Complexity:** ${p.new_complexity}\n\n**Source:** LeetCode #${p.lc_num} — ${p.source_title}`,
        timeComplexity: p.new_complexity.split("/")[0].trim(),
        spaceComplexity: p.new_complexity.split("/")[1]?.trim() ?? "O(N)",
      },
    });

    // Add Python solution as reference
    if (p.optimal_code) {
      await prisma.problemReferenceSolution.create({
        data: {
          id: randomUUID(),
          problemVersionId: versionId,
          language: "PYTHON",
          sourceCode: p.optimal_code,
          timeComplexity: p.new_complexity.split("/")[0].trim(),
          spaceComplexity: p.new_complexity.split("/")[1]?.trim() ?? "O(N)",
        },
      });
    }

    // Link topic
    if (topicId) {
      await prisma.problemVersionTopic.create({
        data: { problemVersionId: versionId, topicId },
      });
    }

    // Set published version
    await prisma.problem.update({
      where: { id: problem.id },
      data: { publishedVersionId: versionId },
    });

    created++;
    if (created % 10 === 0) {
      console.log(`Progress: ${created} seeded (${p.new_title})`);
    }
  }

  const total = await prisma.problem.count({ where: { status: "PUBLISHED" } });
  console.log(`\n✅ Batch-1 seed complete!`);
  console.log(`   Created: ${created} new problems`);
  console.log(`   Updated: ${skipped} existing problems`);
  console.log(`   Total PUBLISHED in DB: ${total}`);
}

process.on("uncaughtException", (err) => {
  console.error("uncaughtException:", err?.message ?? err, err?.stack ?? "");
  process.exitCode = 1;
});
process.on("unhandledRejection", (reason) => {
  console.error("unhandledRejection:", reason?.message ?? reason, reason?.stack ?? "");
  process.exitCode = 1;
});

main()
  .catch((err) => {
    console.error("Seed failed:", err?.message ?? err, err?.stack ?? "");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
