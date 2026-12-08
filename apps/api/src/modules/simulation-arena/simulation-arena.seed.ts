import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type SimulationDiagramSpec = {
  kind: "timeline" | "rail" | "grid" | "ring" | "tree" | "bars" | "flow";
  title: string;
  caption: string;
  mermaid?: string;
};

export interface SeedSimulationProblem {
  code: string;
  title: string;
  difficulty: "ROOKIE" | "CORE" | "ELITE" | "APEX" | "QUANTUM" | "MINDBEND";
  topic: string;
  subtopic: string;
  pattern: string;
  dataStructure: string;
  domain: string;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  exampleText: string;
  constraintsText: string;
  optimalApproach: string;
  complexity: string;
  diagramSpec?: SimulationDiagramSpec;
}

export const INITIAL_SIMULATION_PROBLEMS: SeedSimulationProblem[] = [
  {
    code: "SR-01",
    title: "Freight Elevator Trips",
    difficulty: "ROOKIE",
    topic: "Simulation",
    subtopic: "Ordered batch accumulation",
    pattern: "Sequential capacity simulation",
    dataStructure: "Array (1-D integer)",
    domain: "Warehouse freight operations",
    statement:
      "A warehouse has one freight elevator that starts every trip at the loading dock. Delivery groups queue up in a fixed order and must be shipped in that order. Each group has an integer weight in kilograms. On a single trip, the elevator can carry at most C kilograms in total. Report how many trips the dispatcher must schedule.",
    inputFormat: "Line 1: N and C. Line 2: N integers, the group weights in queue order.",
    outputFormat: "One integer: the number of elevator trips.",
    exampleText: "N=5, C=10, weights = 4 3 5 2 6 -> 3 (trip1: 4+3, trip2: 5+2, trip3: 6)",
    constraintsText: "1 <= N <= 100000; 1 <= C <= 10^9; weight[i] <= C",
    optimalApproach: "One scan with a running sum; increment trips whenever sum + w > C, then reset sum to w.",
    complexity: "O(N) time / O(1) space",
  },
  {
    code: "SR-02",
    title: "Signal Cycle Wait",
    difficulty: "ROOKIE",
    topic: "Simulation",
    subtopic: "Cyclic clock arithmetic",
    pattern: "Modular phase computation",
    dataStructure: "Integer arithmetic",
    domain: "City traffic signals",
    statement:
      "A junction signal runs on a fixed repeating cycle: green for g seconds (0..g-1), then red for r seconds (g..g+r-1). A cab arrives at second t (up to 10^18). Compute the exact wait in seconds.",
    inputFormat: "One line: g, r and t.",
    outputFormat: "One integer: waiting time in seconds.",
    exampleText: "g=5, r=3, t=6 -> 2",
    constraintsText: "1 <= g, r <= 10^9; 0 <= t <= 10^18",
    optimalApproach: "phase = t mod (g + r); answer = 0 if phase < g else (g + r) - phase.",
    complexity: "O(1) time / O(1) space",
    diagramSpec: {
      kind: "timeline",
      title: "Two-Phase Signal Cycle",
      caption: "Seconds 0..g-1 are Green (0 wait); g..g+r-1 are Red (wait until g+r).",
      mermaid: "flowchart LR\n  G[\"Green: 0 .. g-1 (Wait 0)\"] --> R[\"Red: g .. g+r-1 (Wait g+r - phase)\"]\n  R -->|\"Cycle repeats mod (g+r)\"| G",
    },
  },
  {
    code: "SR-06",
    title: "Bouncing Patrol Robot",
    difficulty: "ROOKIE",
    topic: "Simulation",
    subtopic: "Reflection position after k steps",
    pattern: "Triangle-wave folding",
    dataStructure: "Integer arithmetic",
    domain: "Warehouse patrol robots",
    statement:
      "A patrol robot rolls along a straight rail [0..L] starting at s facing L, moving 1m/sec and bouncing instantaneously at 0 and L. Report its exact position after k seconds (k up to 10^18).",
    inputFormat: "One line: L, s and k.",
    outputFormat: "One integer: the position after k seconds.",
    exampleText: "L=6, s=2, k=10 -> 0",
    constraintsText: "1 <= L <= 10^9; 0 <= s <= L; 0 <= k <= 10^18",
    optimalApproach: "p = (s + k) mod (2 * L); answer = p <= L ? p : 2 * L - p.",
    complexity: "O(1) time / O(1) space",
    diagramSpec: {
      kind: "rail",
      title: "1-D Reflected Rail Walk (Period 2L)",
      caption: "Position folds onto a 2L triangle wave without simulating k steps.",
      mermaid: "flowchart LR\n  P0[\"0 (Bounce +1)\"] <-->|\"L metres\"| PL[\"L (Bounce -1)\"]",
    },
  },
  {
    code: "SC-01",
    title: "Circular Delivery Circuit",
    difficulty: "CORE",
    topic: "Simulation",
    subtopic: "Circuit feasibility start point",
    pattern: "Greedy circuit start with running deficit",
    dataStructure: "Array (1-D integer)",
    domain: "Peri-urban delivery circuit",
    statement:
      "A delivery van drives a circular route visiting N hubs. Hub i dispenses f[i] litres and driving to (i+1) mod N consumes c[i] litres. Report the unique 0-indexed start hub, or -1 if impossible.",
    inputFormat: "Line 1: N. Line 2: N integers f[i]. Line 3: N integers c[i].",
    outputFormat: "One integer: 0-indexed start hub or -1.",
    exampleText: "N=5, f = 1 2 3 4 5, c = 3 4 5 1 2 -> 3",
    constraintsText: "1 <= N <= 100000; 0 <= f[i], c[i] <= 10^9",
    optimalApproach: "If sum(f) < sum(c) return -1; reset candidate start to i+1 whenever running tank < 0.",
    complexity: "O(N) time / O(1) space",
    diagramSpec: {
      kind: "ring",
      title: "Circular Hub Ring",
      caption: "Whenever cumulative fuel drops below 0, restart candidate at i + 1.",
      mermaid: "flowchart LR\n  H0[\"Hub 0\"] --> H1[\"Hub 1\"] --> H2[\"Hub 2\"] --> H3[\"Hub 3 (Start)\"] --> H4[\"Hub 4\"] --> H0",
    },
  },
  {
    code: "SC-03",
    title: "Perfect Shuffle Rounds",
    difficulty: "CORE",
    topic: "Simulation & Cycles",
    subtopic: "Permutation cycle length",
    pattern: "Out-shuffle cycle detection",
    dataStructure: "Array permutation",
    domain: "Casino card room",
    statement:
      "A dealer holds 2n cards and repeats a perfect out-shuffle (interleaving top half and bottom half starting with card 1). Report how many rounds restore the original order.",
    inputFormat: "One integer: n (deck size 2n).",
    outputFormat: "One integer: rounds needed.",
    exampleText: "n=3 (6 cards) -> 4",
    constraintsText: "1 <= n <= 500000000",
    optimalApproach: "Compute the multiplicative order of 2 modulo (2n - 1), or LCM of permutation cycle lengths.",
    complexity: "O(n) worst case / O(1) space",
  },
  {
    code: "SC-09",
    title: "Bar Chart Rain Trapping",
    difficulty: "CORE",
    topic: "Two Pointers",
    subtopic: "Water accumulation over bars",
    pattern: "Two-pointer trapping",
    dataStructure: "Array (1-D integer)",
    domain: "Rooftop bar chart wall",
    statement:
      "Compute total water units trapped above rooftop wall segments h[0..N-1] after heavy rain.",
    inputFormat: "Line 1: N. Line 2: N integers h[i].",
    outputFormat: "One integer: total trapped water.",
    exampleText: "N=12, heights = 0 1 0 2 1 0 1 3 2 1 2 1 -> 6",
    constraintsText: "1 <= N <= 100000; 0 <= h[i] <= 10^9",
    optimalApproach: "Two pointers from both ends tracking leftMax and rightMax, advancing the smaller side.",
    complexity: "O(N) time / O(1) space",
    diagramSpec: {
      kind: "bars",
      title: "Skyline Water Trapping",
      caption: "Water at column i = max(0, min(leftMax[i], rightMax[i]) - h[i]).",
    },
  },
  {
    code: "SE-03",
    title: "Locker Toggle Rounds",
    difficulty: "ELITE",
    topic: "Math",
    subtopic: "Divisor-parity counting",
    pattern: "Perfect-square counting under toggling",
    dataStructure: "Integer arithmetic",
    domain: "Hostel locker room",
    statement:
      "n closed lockers undergo k passes. In pass r (1..k), every locker divisible by r is toggled. Report how many lockers end open without simulating.",
    inputFormat: "One line: n and k.",
    outputFormat: "One integer: open lockers after k passes.",
    exampleText: "n=10, k=10 -> 3 (lockers 1, 4, 9)",
    constraintsText: "1 <= k <= n <= 10^18",
    optimalApproach: "Odd divisor count occurs only at perfect squares: floor(isqrt(min(n, k))).",
    complexity: "O(1) time / O(1) space",
  },
  {
    code: "SE-08",
    title: "Spiral Order Lookup",
    difficulty: "ELITE",
    topic: "Simulation",
    subtopic: "Layered traversal indexing",
    pattern: "Spiral layer walking",
    dataStructure: "Grid coordinates",
    domain: "Solar panel inspection rig",
    statement:
      "An n x m solar array is scanned in clockwise spiral order from (1,1). Answer Q queries asking for the (row, col) of the k-th scanned cell.",
    inputFormat: "Line 1: n, m, Q. Next Q lines: integer k.",
    outputFormat: "Q lines: row and column.",
    exampleText: "n=3, m=3, k=5 -> 2 2",
    constraintsText: "1 <= n, m <= 1000; 1 <= Q <= 100000; 1 <= k <= n*m",
    optimalApproach: "Precompute spiral order once in O(n*m) and answer each query in O(1).",
    complexity: "O(n*m + Q) time / O(n*m) space",
    diagramSpec: {
      kind: "grid",
      title: "Clockwise Spiral Layer Traversal",
      caption: "Right -> Down -> Left -> Up, shrinking layer bounds inward.",
    },
  },
  {
    code: "SE-11",
    title: "Tower Move Lookup",
    difficulty: "ELITE",
    topic: "Recurrence & Matrix",
    subtopic: "Move-sequence indexing",
    pattern: "Bit-trick move identification",
    dataStructure: "Integer arithmetic",
    domain: "Puzzle kiosk exhibit",
    statement:
      "For Tower of Hanoi with k disks (A -> C), report the disk number and peg move (X-Y) at the m-th optimal move (1 <= m <= 2^k - 1) without generating all moves.",
    inputFormat: "One line: k and m.",
    outputFormat: "One line: disk number and X-Y move.",
    exampleText: "k=3, m=5 -> 1 B-A",
    constraintsText: "1 <= k <= 60; 1 <= m <= 2^k - 1",
    optimalApproach: "Moving disk = trailingZeros(m) + 1; derive peg direction from k parity and move index m >> trailingZeros(m).",
    complexity: "O(k) time / O(1) space",
    diagramSpec: {
      kind: "tree",
      title: "Hanoi Binary Move Encoding",
      caption: "Trailing zero bits of m give the moving disk; peg rotation depends on disk parity vs k.",
      mermaid: "flowchart TD\n  M[\"Move m (binary)\"] --> TZ[\"disk = ctz(m) + 1\"]\n  M --> DIR[\"Peg cycle fixed by (k - disk) parity\"]",
    },
  },
  {
    code: "SE-20",
    title: "Galton Board Bins",
    difficulty: "ELITE",
    topic: "Combinatorics",
    subtopic: "Binomial path counting",
    pattern: "Binomial coefficients over 2^d paths",
    dataStructure: "Integer arithmetic",
    domain: "Statistics classroom exhibit",
    statement:
      "A Galton board has d peg rows and drops n balls across 2^d paths. Report expected count n * C(d, k) / 2^d rounded to nearest integer for each bin 0..d.",
    inputFormat: "One line: d and n.",
    outputFormat: "One line: d+1 integers.",
    exampleText: "d=4, n=1600 -> 100 400 600 400 100",
    constraintsText: "1 <= d <= 60; 1 <= n <= 10^18",
    optimalApproach: "Compute exact Pascal row d with BigInt, multiply by n, and round division by 2^d.",
    complexity: "O(d^2) time / O(d) space",
  },
  {
    code: "SA-03",
    title: "Guard Patrol Loop Trap",
    difficulty: "APEX",
    topic: "Simulation",
    subtopic: "Grid walk with obstruction turning",
    pattern: "Direction-state cycle detection",
    dataStructure: "Grid with visited-state set",
    domain: "Museum night guard",
    statement:
      "A guard starts at 'S' facing North on an n x m grid ('.' open, 'X' blocked). Each second, step forward if open or turn 90 deg clockwise if blocked. Report EXIT or LOOP and distinct visited cells.",
    inputFormat: "Line 1: n, m. Next n lines: grid.",
    outputFormat: "Verdict (EXIT/LOOP) and distinct visited count.",
    exampleText: "3x3 with obstacles -> LOOP 3",
    constraintsText: "1 <= n, m <= 1000; n*m <= 10^6",
    optimalApproach: "Track (row, col, dir) in a 4*n*m visited bitset; repeat state proves LOOP.",
    complexity: "O(n*m) time / O(n*m) space",
    diagramSpec: {
      kind: "grid",
      title: "Directed Patrol State Space (4 * n * m)",
      caption: "Re-entering the same (cell, facing) signature proves an infinite loop.",
    },
  },
  {
    code: "SA-08",
    title: "Jackalope Matrix Lineage",
    difficulty: "APEX",
    topic: "Recurrence & Matrix",
    subtopic: "Two-term recurrence at astronomic index",
    pattern: "2x2 matrix exponentiation",
    dataStructure: "Matrix (2x2)",
    domain: "Wildlife model spreadsheet",
    statement:
      "Compute x[n] mod p for x[n] = (a*x[n-1] + b*x[n-2]) mod p given x0, x1, a, b, p and n up to 10^18.",
    inputFormat: "One line: x0, x1, a, b, p and n.",
    outputFormat: "One integer: x[n] mod p.",
    exampleText: "x0=1, x1=1, a=2, b=1, p=1000, n=5 -> 41",
    constraintsText: "0 <= n <= 10^18; p <= 10^9 + 7",
    optimalApproach: "Raise companion matrix [[a, b], [1, 0]] to power (n-1) mod p using binary exponentiation.",
    complexity: "O(log n) time / O(1) space",
  },
  {
    code: "SA-16",
    title: "Odometer Skipped Reading",
    difficulty: "APEX",
    topic: "Digit Math",
    subtopic: "Base conversion with a banned digit",
    pattern: "Base-9 reinterpretation",
    dataStructure: "Digit mapping",
    domain: "Vehicle odometer audit",
    statement:
      "An odometer skips every number containing digit 4. Given valid reading count k (up to 10^18), output the k-th 4-free positive integer.",
    inputFormat: "One integer: k.",
    outputFormat: "One integer: k-th 4-free number.",
    exampleText: "k=5 -> 6",
    constraintsText: "1 <= k <= 10^18",
    optimalApproach: "Convert k to base 9 and remap digits {4,5,6,7,8} -> {5,6,7,8,9}.",
    complexity: "O(log k) time / O(log k) space",
  },
  {
    code: "SA-24",
    title: "Nested Repeat Length",
    difficulty: "APEX",
    topic: "Stack",
    subtopic: "Compressed expansion length only",
    pattern: "Stack-based length accumulation",
    dataStructure: "Stack of (multiplier, length) frames",
    domain: "Firmware resource packer",
    statement:
      "Compute expanded length mod 10^9+7 of nested repeat brackets k[str] without materialising the string.",
    inputFormat: "One well-formed string s.",
    outputFormat: "Expanded length mod 10^9+7.",
    exampleText: "2[a2[b]] -> 6",
    constraintsText: "1 <= len(s) <= 100000; 1 <= k <= 10^9",
    optimalApproach: "Push (k, curLen) on '[', pop and add k * curLen on ']' mod 10^9+7.",
    complexity: "O(len(s)) time / O(depth) space",
  },
  {
    code: "SQ-03",
    title: "Column Stacker Period",
    difficulty: "QUANTUM",
    topic: "Simulation & Cycles",
    subtopic: "Repeating piece pattern with height folding",
    pattern: "Per-cycle delta extraction",
    dataStructure: "Column height array",
    domain: "Container yard crane",
    statement:
      "A crane repeats a length-p schedule of (column, height) drops into k columns. Report tallest column height after t pieces (t up to 10^12).",
    inputFormat: "Line 1: k, p, t. Line 2: p pairs (c, h).",
    outputFormat: "One integer: tallest column height.",
    exampleText: "k=3, p=4, t=10, (0,1)(1,2)(0,1)(2,1) -> 6",
    constraintsText: "1 <= k, p <= 100; 1 <= t <= 10^12",
    optimalApproach: "Compute per-period delta, multiply by floor(t/p), and add remainder prefix.",
    complexity: "O(p + k) time / O(k) space",
  },
  {
    code: "SQ-07",
    title: "Bench VM Interpreter",
    difficulty: "QUANTUM",
    topic: "State Machines",
    subtopic: "Register machine with loop detection",
    pattern: "Instruction replay with state hashing",
    dataStructure: "Registers + PC + hash set",
    domain: "Teaching VM sandbox",
    statement:
      "Interpret a register VM (SET, ADD, SUB, JMP, JNZ, HALT over A..H) with budget 100000 and classify HALT, LOOP (repeated pc+registers), or BUDGET.",
    inputFormat: "Line 1: P. Next P lines: instructions/labels.",
    outputFormat: "Verdict, steps executed, and registers A..H.",
    exampleText: "SET A 3 / L: / SUB A 1 / JNZ A L / HALT -> HALT 8 0 0 0 0 0 0 0 0",
    constraintsText: "1 <= P <= 100",
    optimalApproach: "Hash (pc, A..H) tuple before each instruction; emit LOOP on first collision.",
    complexity: "O(budget) time / O(states) space",
    diagramSpec: {
      kind: "flow",
      title: "VM Termination Classifier",
      caption: "HALT -> immediate stop; repeated (pc, regs) -> LOOP; step == 100000 -> BUDGET.",
      mermaid: "flowchart TD\n  F[\"Fetch Instruction at pc\"] --> H{\"Seen (pc, regs)?\"}\n  H -->|Yes| L[\"Return LOOP\"]\n  H -->|No| E[\"Execute & Increment Steps\"]\n  E --> C{\"HALT or Budget=0?\"}\n  C -->|HALT| OK[\"Return HALT\"]\n  C -->|Budget=0| B[\"Return BUDGET\"]",
    },
  },
  {
    code: "SQ-11",
    title: "Four-Free Readings",
    difficulty: "QUANTUM",
    topic: "Digit Math",
    subtopic: "Counting numbers avoiding a digit",
    pattern: "Digit DP counting",
    dataStructure: "Digit-position DP table",
    domain: "Odometer audit ledger",
    statement:
      "Count positive integers in [1..N] (N up to 10^18 - 1) whose decimal representation contains no digit 4.",
    inputFormat: "One decimal string N.",
    outputFormat: "One integer: count of 4-free numbers.",
    exampleText: "N=25 -> 22",
    constraintsText: "1 <= N <= 10^18 - 1",
    optimalApproach: "Digit DP with (pos, tight) counting 9 valid choices per position (excluding 4).",
    complexity: "O(digits) time / O(digits) space",
  },
  {
    code: "SQ-19",
    title: "Platoon Merge Count",
    difficulty: "QUANTUM",
    topic: "Simulation",
    subtopic: "Clamp-chain traffic convergence",
    pattern: "Prefix-minimum position formula",
    dataStructure: "Prefix minima",
    domain: "Highway platooning study",
    statement:
      "n cars advance by s[i] each second but clamp to (car_ahead - 1). After T seconds (up to 10^9), report total clusters and cars inside multi-car clusters.",
    inputFormat: "Line 1: n, T. Line 2: positions. Line 3: speeds.",
    outputFormat: "Cluster count and jammed car count.",
    exampleText: "n=3, T=3, p=10 6 0, s=2 3 3 -> 2 2",
    constraintsText: "1 <= n <= 100000; 1 <= T <= 10^9",
    optimalApproach: "pos_i(T) = min_{j<=i} (p_j + s_j*T - (i - j)); scan gaps == 1.",
    complexity: "O(n) time / O(1) space",
  },
  {
    code: "SM-01",
    title: "Inverse Elimination Table",
    difficulty: "MINDBEND",
    topic: "Simulation & Cycles",
    subtopic: "Reverse-engineer a counting-out process",
    pattern: "Inverse Josephus reconstruction",
    dataStructure: "Insertion-order list / Fenwick",
    domain: "Historical seating reconstruction",
    statement:
      "Given n, k, start p, survivor s, and the exact Josephus removal order r[1..n-1], reconstruct the original clockwise seating starting from p.",
    inputFormat: "Line 1: n, k, p, s. Line 2: n-1 removed labels.",
    outputFormat: "n labels in clockwise seating order.",
    exampleText: "n=5, k=2, p=1, s=3, removed=2 4 1 5 -> 1 2 3 4 5",
    constraintsText: "1 <= n <= 100000; 1 <= k <= 10^9",
    optimalApproach: "Start with [s] and re-insert removed members backwards at their pre-removal circular index.",
    complexity: "O(n log n) time / O(n) space",
  },
  {
    code: "SM-04",
    title: "Seam-Flip Courier Loop",
    difficulty: "MINDBEND",
    topic: "Simulation & Cycles",
    subtopic: "Orientation flips at a seam crossing",
    pattern: "Compound period of position and orientation",
    dataStructure: "Position and direction scalars",
    domain: "Courier belt seam",
    statement:
      "A courier walks a circular ring [0..L-1]. Crossing the seam between L-1 and 0 flips walking direction (+1 <-> -1). Report position and facing after t seconds (up to 10^18).",
    inputFormat: "One line: L, s, f, t.",
    outputFormat: "Position and facing (+1 or -1).",
    exampleText: "L=6, s=2, f=+1, t=10 -> 0 -1",
    constraintsText: "1 <= L <= 10^9; 1 <= t <= 10^18",
    optimalApproach: "Fold onto 2L triangle wave and track seam-crossing parity.",
    complexity: "O(1) time / O(1) space",
  },
  {
    code: "SM-14",
    title: "Grain Pile Stabiliser",
    difficulty: "MINDBEND",
    topic: "Simulation",
    subtopic: "Sandpile toppling to rest",
    pattern: "Sequential avalanche with threshold topples",
    dataStructure: "Grid of grain counts",
    domain: "Silo loading simulator",
    statement:
      "Drop k grains one at a time onto the centre of an n x n sandpile grid. Whenever any cell reaches >= 4 grains, topple in row-major order sending 1 grain to each orthogonal neighbour (border spills vanish).",
    inputFormat: "One line: n and k.",
    outputFormat: "n lines: final grain grid.",
    exampleText: "n=3, k=8 -> 0 2 0 / 2 0 2 / 0 2 0",
    constraintsText: "1 <= n <= 50; 1 <= k <= 100000",
    optimalApproach: "Worklist-driven avalanche stabilisation after each drop.",
    complexity: "O(k * avalanche) time / O(n^2) space",
    diagramSpec: {
      kind: "grid",
      title: "Abelian Sandpile Topple (Threshold >= 4)",
      caption: "Cell >= 4 distributes +1 to N/S/E/W neighbours; edge overflow vanishes.",
    },
  },
  {
    code: "SM-19",
    title: "Twin Chime Convergence",
    difficulty: "MINDBEND",
    topic: "Number Theory",
    subtopic: "Two-clock common instants via CRT",
    pattern: "Congruence pair solving with lcm stepping",
    dataStructure: "Congruence solution",
    domain: "Twin bell tower",
    statement:
      "Clock A chimes at multiples of a; Clock B chimes when (t + o) mod b == 0. Find the k-th simultaneous chime minute (k up to 10^18), or -1.",
    inputFormat: "One line: a, b, o, k.",
    outputFormat: "k-th simultaneous minute or -1.",
    exampleText: "a=3, b=4, o=2, k=2 -> 18",
    constraintsText: "1 <= a, b <= 10^9; 1 <= k <= 10^18",
    optimalApproach: "Use extended GCD / CRT for minimal t0 >= 0, then return t0 + (k - 1) * lcm(a, b).",
    complexity: "O(log(a+b)) time / O(1) space",
  },
];

export const DIFFICULTY_SCORE_POINTS: Record<string, number> = {
  ROOKIE: 10,
  CORE: 20,
  ELITE: 35,
  APEX: 50,
  QUANTUM: 75,
  MINDBEND: 100,
};

export const INITIAL_SIMULATION_CONTESTS = [
  {
    slug: "sim-apex-grand-prix",
    title: "Simulation Grand Prix: Apex & Quantum Gauntlet",
    description:
      "High-level competitive simulation contest featuring state-machine loop detection, matrix recurrences, and 10^18 horizon folding.",
    tierFocus: "APEX_QUANTUM",
    durationMinutes: 120,
    status: "LIVE",
    problemCodes: ["SA-03", "SA-08", "SQ-03", "SQ-07"],
  },
  {
    slug: "sim-mindbend-championship",
    title: "Mindbend Simulation Championship (Unique Tier)",
    description:
      "Hardest simulation and number-theory contest: inverse Josephus, seam-flip rings, abelian sandpiles, and CRT clock convergence.",
    tierFocus: "MINDBEND",
    durationMinutes: 150,
    status: "LIVE",
    problemCodes: ["SM-01", "SM-04", "SM-14", "SM-19"],
  },
];

const DIFF_MAP: Record<string, SeedSimulationProblem["difficulty"]> = {
  rookie: "ROOKIE",
  core: "CORE",
  elite: "ELITE",
  apex: "APEX",
  quantum: "QUANTUM",
  mindbend: "MINDBEND",
};

function inferDiagramSpec(p: {
  code: string;
  title: string;
  topic: string;
  statement: string;
}): SimulationDiagramSpec | undefined {
  const existing = INITIAL_SIMULATION_PROBLEMS.find((x) => x.code === p.code)?.diagramSpec;
  if (existing) return existing;
  const hay = `${p.title} ${p.topic} ${p.statement}`.toLowerCase();
  if (hay.includes("grid") || hay.includes("spiral") || hay.includes("sandpile") || hay.includes("garden")) {
    return { kind: "grid", title: p.title, caption: "2-D grid state transitions and boundary tracking." };
  }
  if (hay.includes("circle") || hay.includes("ring") || hay.includes("roundabout") || hay.includes("josephus")) {
    return { kind: "ring", title: p.title, caption: "Circular ring topology with wraparound transitions." };
  }
  if (hay.includes("rail") || hay.includes("bounce") || hay.includes("platoon") || hay.includes("bus")) {
    return { kind: "rail", title: p.title, caption: "1-D position & direction trajectory." };
  }
  if (hay.includes("cycle") || hay.includes("period") || hay.includes("signal") || hay.includes("clock")) {
    return { kind: "timeline", title: p.title, caption: "Periodic phase & cycle folding diagram." };
  }
  if (hay.includes("vm") || hay.includes("state") || hay.includes("rewrite")) {
    return { kind: "flow", title: p.title, caption: "State-machine transition and termination classifier." };
  }
  return undefined;
}

export function loadAllSim150Problems(): SeedSimulationProblem[] {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(here, "sim-150-bank.json"),
    resolve(process.cwd(), "src/modules/simulation-arena/sim-150-bank.json"),
    resolve(process.cwd(), "apps/api/src/modules/simulation-arena/sim-150-bank.json"),
  ];
  const jsonPath = candidates.find((c) => existsSync(c));
  if (!jsonPath) {
    return INITIAL_SIMULATION_PROBLEMS;
  }

  const raw = JSON.parse(readFileSync(jsonPath, "utf8")) as {
    problems?: Array<Record<string, string>>;
  };
  const list = Array.isArray(raw.problems) ? raw.problems : [];
  return list.map((item) => {
    const code = String(item.id ?? "").trim().toUpperCase();
    const diffKey = String(item.diff ?? "core").trim().toLowerCase();
    const difficulty = DIFF_MAP[diffKey] ?? "CORE";
    return {
      code,
      title: String(item.title ?? code),
      difficulty,
      topic: String(item.topic ?? "Simulation"),
      subtopic: String(item.sub ?? item.topic ?? "Simulation"),
      pattern: String(item.pattern ?? "Simulation"),
      dataStructure: String(item.ds ?? "Standard"),
      domain: String(item.domain ?? "Engineering"),
      statement: String(item.statement ?? ""),
      inputFormat: String(item.inp ?? ""),
      outputFormat: String(item.out ?? ""),
      exampleText: String(item.example ?? ""),
      constraintsText: String(item.constraints ?? ""),
      optimalApproach: String(item.optimal ?? ""),
      complexity: String(item.complexity ?? "O(N)"),
      diagramSpec: inferDiagramSpec({
        code,
        title: String(item.title ?? ""),
        topic: String(item.topic ?? ""),
        statement: String(item.statement ?? ""),
      }),
    };
  });
}
