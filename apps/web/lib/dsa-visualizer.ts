import type { PublicProblem } from "./problems-api";

export interface DsaGraphFrameState {
  visitedNodes: number[];
  activeNode: number | null;
  visitedEdges: string[];
  activeEdge: string | null;
}

export interface DsaTraceFrame {
  step: number;
  line: number;
  variables: Record<string, string | number | boolean | null>;
  arrayState: number[];
  highlightIndices: number[];
  sortedIndices?: number[];
  graphState?: DsaGraphFrameState;
  comparisons: number;
  swaps: number;
  note: string;
}

export interface DsaTraceMetrics {
  totalSteps: number;
  comparisons: number;
  swaps: number;
  timeComplexity: string;
  spaceComplexity: string;
}

export type DsaAlgorithmFamily =
  | "two-pointers"
  | "sliding-window"
  | "binary-search"
  | "dp-kadane"
  | "stack"
  | "hashing"
  | "dfs-graph"
  | "bfs-graph"
  | "sorting";

export interface ProblemVisualizationResult {
  algorithmKey: DsaAlgorithmFamily;
  algorithmLabel: string;
  timeComplexity: string;
  spaceComplexity: string;
  defaultArray: number[];
  defaultTarget: number;
  expectedOutput: string;
  code: string;
  frames: DsaTraceFrame[];
  metrics: DsaTraceMetrics;
}

export const VISUALIZER_GRAPH_NODES: Array<{ id: number; x: number; y: number }> = [
  { id: 1, x: 55, y: 75 },
  { id: 12, x: 135, y: 45 },
  { id: 2, x: 90, y: 175 },
  { id: 10, x: 100, y: 265 },
  { id: 8, x: 265, y: 125 },
  { id: 7, x: 420, y: 65 },
  { id: 3, x: 430, y: 265 },
  { id: 11, x: 615, y: 55 },
  { id: 5, x: 690, y: 125 },
  { id: 9, x: 710, y: 260 },
];

export const VISUALIZER_GRAPH_EDGES: Array<{ u: number; v: number; w: number }> = [
  { u: 1, v: 12, w: 10 },
  { u: 1, v: 2, w: 10 },
  { u: 12, v: 2, w: 18 },
  { u: 12, v: 8, w: 21 },
  { u: 2, v: 10, w: 13 },
  { u: 2, v: 8, w: 25 },
  { u: 2, v: 3, w: 3 },
  { u: 10, v: 8, w: 31 },
  { u: 10, v: 3, w: 45 },
  { u: 8, v: 7, w: 21 },
  { u: 8, v: 3, w: 30 },
  { u: 8, v: 9, w: 61 },
  { u: 7, v: 3, w: 28 },
  { u: 7, v: 11, w: 25 },
  { u: 3, v: 11, w: 38 },
  { u: 3, v: 5, w: 40 },
  { u: 3, v: 9, w: 36 },
  { u: 11, v: 5, w: 12 },
  { u: 5, v: 9, w: 21 },
];

function edgeKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

/**
 * Extracts numeric array + optional target/k from a problem's sample input.
 */
export function parseSampleInput(
  rawInput: string | undefined,
  fallbackArray: number[] = [2, 7, 11, 15, 23, 31],
  fallbackTarget = 9,
): { array: number[]; target: number } {
  if (!rawInput || !rawInput.trim()) {
    return { array: fallbackArray, target: fallbackTarget };
  }

  // Try bracketed array first, e.g. nums = [2, 7, 11, 15], target = 9
  const bracketMatch = rawInput.match(/\[([^\]]+)\]/);
  const targetMatch = rawInput.match(/(?:target|k|key|sum|x)\s*=\s*(-?\d+)/i);

  if (bracketMatch) {
    const arr = bracketMatch[1]
      .split(/[\s,]+/)
      .map((token) => Number(token))
      .filter((n) => Number.isFinite(n))
      .slice(0, 14);
    if (arr.length >= 2) {
      let target = targetMatch ? Number(targetMatch[1]) : fallbackTarget;
      if (!targetMatch) {
        const afterBracket = rawInput.slice((bracketMatch.index ?? 0) + bracketMatch[0].length);
        const trailingNum = afterBracket.match(/-?\d+/);
        if (trailingNum) target = Number(trailingNum[0]);
      }
      return { array: arr, target };
    }
  }

  // Competitive-programming style: "n\na1 a2 a3..." or space-separated numbers
  const allNums = (rawInput.match(/-?\d+/g) ?? [])
    .map(Number)
    .filter((n) => Number.isFinite(n));

  if (allNums.length >= 3) {
    const first = allNums[0];
    // If first number matches remaining count (or count - 1 with trailing target)
    if (first > 1 && first <= 14 && allNums.length - 1 === first) {
      return { array: allNums.slice(1), target: allNums[1] + allNums[allNums.length - 1] };
    }
    if (first > 1 && first <= 14 && allNums.length - 2 === first) {
      return { array: allNums.slice(1, 1 + first), target: allNums[allNums.length - 1] };
    }
    return { array: allNums.slice(0, 12), target: allNums[allNums.length - 1] };
  }

  if (allNums.length === 2) {
    return { array: [allNums[0], allNums[1], allNums[0] + allNums[1]], target: allNums[1] };
  }

  // String input (e.g. "abcabcbb"): convert char codes relative to 'a' for visual bars
  const quoted = rawInput.match(/"([^"]{2,16})"/);
  if (quoted) {
    const chars = quoted[1].split("").map((ch) => ch.charCodeAt(0));
    return { array: chars, target: chars[0] ?? 97 };
  }

  return { array: fallbackArray, target: fallbackTarget };
}

export function detectAlgorithmFamily(problem: PublicProblem): {
  key: DsaAlgorithmFamily;
  label: string;
} {
  const hay = [
    problem.slug,
    problem.title,
    ...problem.tags.map((t) => `${t.slug} ${t.name}`),
    ...problem.topics.map((t) => `${t.slug} ${t.name}`),
  ]
    .join(" ")
    .toLowerCase();

  if (/\b(bfs|breadth-first|level-order|shortest-path)\b/.test(hay)) {
    return { key: "bfs-graph", label: "Breadth-First Search (BFS)" };
  }
  if (/\b(dfs|depth-first|graph|tree|backtracking|island|topological)\b/.test(hay)) {
    return { key: "dfs-graph", label: "Depth-First Search (DFS)" };
  }
  if (/\b(binary-search|binary search|rotated|lower-bound|upper-bound|peak)\b/.test(hay)) {
    return { key: "binary-search", label: "Binary Search" };
  }
  if (/\b(sliding-window|sliding window|substring|subarray-sum|window)\b/.test(hay)) {
    return { key: "sliding-window", label: "Sliding Window" };
  }
  if (/\b(two-pointers|two pointers|3sum|container|palindrome|sorted-squares|purge|remove|dedupe|in-place|inplace|partition|zeroes)\b/.test(hay)) {
    return { key: "two-pointers", label: "Two Pointers" };
  }
  if (/\b(stack|monotonic|parentheses|bracket|temperatures|histogram)\b/.test(hay)) {
    return { key: "stack", label: "Stack / Monotonic Stack" };
  }
  if (/\b(dp|dynamic-programming|dynamic programming|kadane|knapsack|robber|stairs|coin)\b/.test(hay)) {
    return { key: "dp-kadane", label: "Dynamic Programming (State Transition)" };
  }
  if (/\b(hash|hashing|two-sum|anagram|frequency|duplicate|map|set)\b/.test(hay)) {
    return { key: "hashing", label: "Hash Map Lookup" };
  }
  return { key: "sorting", label: "Sorting & Greedy Scan" };
}

export function buildProblemVisualization(
  problem: PublicProblem,
  customArray?: number[],
  customTarget?: number,
): ProblemVisualizationResult {
  const detected = detectAlgorithmFamily(problem);
  const sample = problem.examples[0];
  const parsed = parseSampleInput(sample?.input);
  const arr = (customArray && customArray.length >= 2 ? customArray : parsed.array).slice(0, 14);
  const target = customTarget !== undefined && !Number.isNaN(customTarget) ? customTarget : parsed.target;
  const expectedOutput = sample?.output?.trim() || "—";

  const frames: DsaTraceFrame[] = [];
  let comparisons = 0;
  let swaps = 0;

  if (detected.key === "dfs-graph" || detected.key === "bfs-graph") {
    const adj: Record<number, number[]> = {
      1: [12, 2],
      12: [1, 2, 8],
      2: [1, 12, 10, 8, 3],
      10: [2, 8, 3],
      8: [12, 2, 10, 7, 3, 9],
      7: [8, 3, 11],
      3: [2, 10, 8, 7, 11, 5, 9],
      11: [7, 3, 5],
      5: [11, 3, 9],
      9: [8, 3, 5],
    };
    const visited: number[] = [];
    const visitedEdges: string[] = [];
    const seen = new Set<number>();

    if (detected.key === "dfs-graph") {
      const dfs = (u: number, parent: number | null) => {
        seen.add(u);
        visited.push(u);
        if (parent !== null) visitedEdges.push(edgeKey(parent, u));
        comparisons += 1;
        frames.push({
          step: frames.length,
          line: 2,
          variables: { problem: problem.slug, current: u, parent, visited: visited.length },
          arrayState: [...visited],
          highlightIndices: [visited.length - 1],
          graphState: {
            visitedNodes: [...visited],
            activeNode: u,
            visitedEdges: [...visitedEdges],
            activeEdge: parent !== null ? edgeKey(parent, u) : null,
          },
          comparisons,
          swaps,
          note: `DFS visits node ${u}${parent !== null ? ` from ${parent}` : " (start)"}`,
        });
        for (const nxt of adj[u] ?? []) {
          if (!seen.has(nxt)) dfs(nxt, u);
        }
      };
      dfs(1, null);
    } else {
      const queue: Array<{ u: number; parent: number | null }> = [{ u: 1, parent: null }];
      seen.add(1);
      while (queue.length > 0) {
        const cur = queue.shift()!;
        visited.push(cur.u);
        if (cur.parent !== null) visitedEdges.push(edgeKey(cur.parent, cur.u));
        comparisons += 1;
        frames.push({
          step: frames.length,
          line: 4,
          variables: { problem: problem.slug, current: cur.u, queueSize: queue.length, visited: visited.length },
          arrayState: [...visited],
          highlightIndices: [visited.length - 1],
          graphState: {
            visitedNodes: [...visited],
            activeNode: cur.u,
            visitedEdges: [...visitedEdges],
            activeEdge: cur.parent !== null ? edgeKey(cur.parent, cur.u) : null,
          },
          comparisons,
          swaps,
          note: `BFS dequeues node ${cur.u}${cur.parent !== null ? ` via ${cur.parent}` : " (root)"}`,
        });
        for (const nxt of adj[cur.u] ?? []) {
          if (!seen.has(nxt)) {
            seen.add(nxt);
            queue.push({ u: nxt, parent: cur.u });
          }
        }
      }
    }

    const code =
      detected.key === "dfs-graph"
        ? `function solveDFS(graph, node, visited = new Set()) {\n  visited.add(node);\n  for (const next of graph[node]) {\n    if (!visited.has(next)) {\n      solveDFS(graph, next, visited);\n    }\n  }\n}`
        : `function solveBFS(graph, start) {\n  const queue = [start], visited = new Set([start]);\n  while (queue.length > 0) {\n    const node = queue.shift();\n    for (const next of graph[node]) {\n      if (!visited.has(next)) { visited.add(next); queue.push(next); }\n    }\n  }\n}`;

    return {
      algorithmKey: detected.key,
      algorithmLabel: detected.label,
      timeComplexity: "O(V + E)",
      spaceComplexity: "O(V)",
      defaultArray: arr,
      defaultTarget: target,
      expectedOutput,
      code,
      frames,
      metrics: {
        totalSteps: frames.length,
        comparisons,
        swaps,
        timeComplexity: "O(V + E)",
        spaceComplexity: "O(V)",
      },
    };
  }

  if (detected.key === "binary-search") {
    const sorted = [...arr].sort((a, b) => a - b);
    let left = 0;
    let right = sorted.length - 1;
    let foundIdx = -1;
    frames.push({
      step: 0,
      line: 2,
      variables: { left, right, target },
      arrayState: [...sorted],
      highlightIndices: [left, right],
      comparisons: 0,
      swaps: 0,
      note: `Binary search for target=${target} in sorted array`,
    });
    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      comparisons += 1;
      frames.push({
        step: frames.length,
        line: 5,
        variables: { left, mid, right, "nums[mid]": sorted[mid], target },
        arrayState: [...sorted],
        highlightIndices: [left, mid, right],
        sortedIndices: foundIdx >= 0 ? [foundIdx] : [],
        comparisons,
        swaps,
        note: `Check mid=${mid} (val=${sorted[mid]}) vs target=${target}`,
      });
      if (sorted[mid] === target) {
        foundIdx = mid;
        frames.push({
          step: frames.length,
          line: 6,
          variables: { foundIndex: mid, value: sorted[mid] },
          arrayState: [...sorted],
          highlightIndices: [],
          sortedIndices: [mid],
          comparisons,
          swaps,
          note: `Found target ${target} at index ${mid}`,
        });
        break;
      }
      if (sorted[mid] < target) left = mid + 1;
      else right = mid - 1;
    }
    const code = `function binarySearch(nums, target) {\n  let left = 0, right = nums.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (nums[mid] === target) return mid;\n    if (nums[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}`;
    return {
      algorithmKey: "binary-search",
      algorithmLabel: detected.label,
      timeComplexity: "O(log N)",
      spaceComplexity: "O(1)",
      defaultArray: sorted,
      defaultTarget: target,
      expectedOutput,
      code,
      frames,
      metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(log N)", spaceComplexity: "O(1)" },
    };
  }

  if (detected.key === "two-pointers") {
    const sorted = [...arr].sort((a, b) => a - b);
    let left = 0;
    let right = sorted.length - 1;
    frames.push({
      step: 0,
      line: 2,
      variables: { left, right, target },
      arrayState: [...sorted],
      highlightIndices: [left, right],
      comparisons: 0,
      swaps: 0,
      note: `Initialize two pointers: left=0, right=${right}`,
    });
    while (left < right) {
      const sum = sorted[left] + sorted[right];
      comparisons += 1;
      frames.push({
        step: frames.length,
        line: 4,
        variables: { left, right, sum, target },
        arrayState: [...sorted],
        highlightIndices: [left, right],
        comparisons,
        swaps,
        note: `nums[${left}] (${sorted[left]}) + nums[${right}] (${sorted[right]}) = ${sum}`,
      });
      if (sum === target) {
        frames.push({
          step: frames.length,
          line: 5,
          variables: { left, right, sum, matched: true },
          arrayState: [...sorted],
          highlightIndices: [],
          sortedIndices: [left, right],
          comparisons,
          swaps,
          note: `Match found at indices [${left}, ${right}]!`,
        });
        break;
      }
      if (sum < target) left += 1;
      else right -= 1;
    }
    const code = `function twoPointers(nums, target) {\n  let left = 0, right = nums.length - 1;\n  while (left < right) {\n    const sum = nums[left] + nums[right];\n    if (sum === target) return [left, right];\n    if (sum < target) left++;\n    else right--;\n  }\n  return [];\n}`;
    return {
      algorithmKey: "two-pointers",
      algorithmLabel: detected.label,
      timeComplexity: "O(N)",
      spaceComplexity: "O(1)",
      defaultArray: sorted,
      defaultTarget: target,
      expectedOutput,
      code,
      frames,
      metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(N)", spaceComplexity: "O(1)" },
    };
  }

  if (detected.key === "sliding-window") {
    const k = Math.max(2, Math.min(arr.length, Math.abs(target) > 0 && Math.abs(target) < arr.length ? Math.abs(target) : 3));
    let winSum = 0;
    let best = -Infinity;
    let bestStart = 0;
    for (let i = 0; i < arr.length; i++) {
      winSum += arr[i];
      comparisons += 1;
      if (i >= k) winSum -= arr[i - k];
      const start = Math.max(0, i - k + 1);
      const winIndices = Array.from({ length: i - start + 1 }, (_, idx) => start + idx);
      if (i >= k - 1 && winSum > best) {
        best = winSum;
        bestStart = start;
      }
      frames.push({
        step: frames.length,
        line: i >= k - 1 ? 5 : 3,
        variables: { left: start, right: i, windowSum: winSum, bestSum: best === -Infinity ? winSum : best, k },
        arrayState: [...arr],
        highlightIndices: winIndices,
        sortedIndices: best > -Infinity ? Array.from({ length: k }, (_, idx) => bestStart + idx) : [],
        comparisons,
        swaps,
        note: `Window [${start}..${i}] sum = ${winSum}`,
      });
    }
    const code = `function maxWindow(nums, k) {\n  let sum = 0, best = -Infinity;\n  for (let right = 0; right < nums.length; right++) {\n    sum += nums[right];\n    if (right >= k) sum -= nums[right - k];\n    if (right >= k - 1) best = Math.max(best, sum);\n  }\n  return best;\n}`;
    return {
      algorithmKey: "sliding-window",
      algorithmLabel: detected.label,
      timeComplexity: "O(N)",
      spaceComplexity: "O(1)",
      defaultArray: arr,
      defaultTarget: k,
      expectedOutput,
      code,
      frames,
      metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(N)", spaceComplexity: "O(1)" },
    };
  }

  if (detected.key === "dp-kadane") {
    let curr = arr[0];
    let best = arr[0];
    let start = 0;
    let bestL = 0;
    let bestR = 0;
    frames.push({
      step: 0,
      line: 2,
      variables: { i: 0, curr, best },
      arrayState: [...arr],
      highlightIndices: [0],
      sortedIndices: [0],
      comparisons: 0,
      swaps: 0,
      note: `Base DP state: curr=${curr}, best=${best}`,
    });
    for (let i = 1; i < arr.length; i++) {
      comparisons += 1;
      if (curr + arr[i] < arr[i]) {
        curr = arr[i];
        start = i;
      } else {
        curr += arr[i];
      }
      if (curr > best) {
        best = curr;
        bestL = start;
        bestR = i;
      }
      frames.push({
        step: frames.length,
        line: 4,
        variables: { i, "nums[i]": arr[i], curr, best },
        arrayState: [...arr],
        highlightIndices: [i],
        sortedIndices: Array.from({ length: bestR - bestL + 1 }, (_, k) => bestL + k),
        comparisons,
        swaps,
        note: `Step i=${i}: curr=${curr}, best=${best}`,
      });
    }
    const code = `function solveDP(nums) {\n  let curr = nums[0], best = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    curr = Math.max(nums[i], curr + nums[i]);\n    best = Math.max(best, curr);\n  }\n  return best;\n}`;
    return {
      algorithmKey: "dp-kadane",
      algorithmLabel: detected.label,
      timeComplexity: "O(N)",
      spaceComplexity: "O(1)",
      defaultArray: arr,
      defaultTarget: target,
      expectedOutput,
      code,
      frames,
      metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(N)", spaceComplexity: "O(1)" },
    };
  }

  if (detected.key === "hashing") {
    const seen = new Map<number, number>();
    frames.push({
      step: 0,
      line: 2,
      variables: { target, mapSize: 0 },
      arrayState: [...arr],
      highlightIndices: [],
      comparisons: 0,
      swaps: 0,
      note: `Initialize empty HashMap to scan for target=${target}`,
    });
    for (let i = 0; i < arr.length; i++) {
      const need = target - arr[i];
      comparisons += 1;
      if (seen.has(need)) {
        const j = seen.get(need)!;
        frames.push({
          step: frames.length,
          line: 5,
          variables: { i, val: arr[i], complement: need, matchedIdx: j },
          arrayState: [...arr],
          highlightIndices: [],
          sortedIndices: [j, i],
          comparisons,
          swaps,
          note: `Hash hit! map[${need}] = ${j} pairs with index ${i} (${arr[i]})`,
        });
        break;
      }
      seen.set(arr[i], i);
      frames.push({
        step: frames.length,
        line: 6,
        variables: { i, val: arr[i], need, mapSize: seen.size },
        arrayState: [...arr],
        highlightIndices: [i],
        comparisons,
        swaps,
        note: `Store map[${arr[i]}] = ${i} (looking for ${need})`,
      });
    }
    const code = `function hashLookup(nums, target) {\n  const map = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (map.has(need)) return [map.get(need), i];\n    map.set(nums[i], i);\n  }\n  return [];\n}`;
    return {
      algorithmKey: "hashing",
      algorithmLabel: detected.label,
      timeComplexity: "O(N)",
      spaceComplexity: "O(N)",
      defaultArray: arr,
      defaultTarget: target,
      expectedOutput,
      code,
      frames,
      metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(N)", spaceComplexity: "O(N)" },
    };
  }

  if (detected.key === "stack") {
    const stack: number[] = [];
    for (let i = 0; i < arr.length; i++) {
      comparisons += 1;
      while (stack.length > 0 && arr[stack[stack.length - 1]] < arr[i]) {
        const popped = stack.pop()!;
        swaps += 1;
        frames.push({
          step: frames.length,
          line: 5,
          variables: { i, poppedIdx: popped, nextGreater: arr[i], stackTop: stack[stack.length - 1] ?? null },
          arrayState: [...arr],
          highlightIndices: [i, popped],
          sortedIndices: [...stack],
          comparisons,
          swaps,
          note: `Pop index ${popped} (${arr[popped]} < ${arr[i]})`,
        });
      }
      stack.push(i);
      frames.push({
        step: frames.length,
        line: 6,
        variables: { i, pushedVal: arr[i], stackSize: stack.length },
        arrayState: [...arr],
        highlightIndices: [i],
        sortedIndices: [...stack],
        comparisons,
        swaps,
        note: `Push index ${i} (val=${arr[i]}) onto stack`,
      });
    }
    const code = `function monotonicStack(nums) {\n  const stack = [], res = Array(nums.length).fill(-1);\n  for (let i = 0; i < nums.length; i++) {\n    while (stack.length && nums[stack.at(-1)] < nums[i]) {\n      res[stack.pop()] = nums[i];\n    }\n    stack.push(i);\n  }\n  return res;\n}`;
    return {
      algorithmKey: "stack",
      algorithmLabel: detected.label,
      timeComplexity: "O(N)",
      spaceComplexity: "O(N)",
      defaultArray: arr,
      defaultTarget: target,
      expectedOutput,
      code,
      frames,
      metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(N)", spaceComplexity: "O(N)" },
    };
  }

  // Default: Sorting & Greedy scan on the real problem array
  const work = [...arr];
  const sorted: number[] = [];
  frames.push({
    step: 0,
    line: 2,
    variables: { n: work.length },
    arrayState: [...work],
    highlightIndices: [],
    sortedIndices: [],
    comparisons: 0,
    swaps: 0,
    note: `Initial state from ${problem.title} sample input`,
  });
  for (let i = 0; i < work.length - 1; i++) {
    for (let j = 0; j < work.length - i - 1; j++) {
      comparisons += 1;
      frames.push({
        step: frames.length,
        line: 4,
        variables: { i, j, "arr[j]": work[j], "arr[j+1]": work[j + 1] },
        arrayState: [...work],
        highlightIndices: [j, j + 1],
        sortedIndices: [...sorted],
        comparisons,
        swaps,
        note: `Compare arr[${j}] (${work[j]}) vs arr[${j + 1}] (${work[j + 1]})`,
      });
      if (work[j] > work[j + 1]) {
        [work[j], work[j + 1]] = [work[j + 1], work[j]];
        swaps += 1;
        frames.push({
          step: frames.length,
          line: 5,
          variables: { i, j, swapped: true },
          arrayState: [...work],
          highlightIndices: [j, j + 1],
          sortedIndices: [...sorted],
          comparisons,
          swaps,
          note: `Swapped indices ${j} and ${j + 1}`,
        });
      }
    }
    sorted.push(work.length - 1 - i);
  }
  if (work.length > 0) sorted.push(0);

  const code = `function sortAndScan(arr) {\n  for (let i = 0; i < arr.length - 1; i++) {\n    for (let j = 0; j < arr.length - i - 1; j++) {\n      if (arr[j] > arr[j + 1]) {\n        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];\n      }\n    }\n  }\n  return arr;\n}`;

  return {
    algorithmKey: "sorting",
    algorithmLabel: detected.label,
    timeComplexity: "O(N log N)",
    spaceComplexity: "O(1)",
    defaultArray: arr,
    defaultTarget: target,
    expectedOutput,
    code,
    frames,
    metrics: { totalSteps: frames.length, comparisons, swaps, timeComplexity: "O(N log N)", spaceComplexity: "O(1)" },
  };
}
