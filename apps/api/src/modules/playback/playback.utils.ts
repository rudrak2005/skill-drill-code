import vm from "node:vm";

export const VISUALIZATION_PLAYBACK_VERSION = "day64-65-visualization-playback-v1";

export interface GraphFrameState {
  visitedNodes: number[];
  activeNode: number | null;
  visitedEdges: string[];
  activeEdge: string | null;
}

export interface TraceFrame {
  step: number;
  line: number;
  variables: Record<string, string | number | boolean | null>;
  arrayState: number[];
  highlightIndices: number[];
  sortedIndices?: number[];
  graphState?: GraphFrameState;
  comparisons: number;
  swaps: number;
  note: string;
}

export interface TraceMetrics {
  totalSteps: number;
  comparisons: number;
  swaps: number;
  timeComplexity: string;
  spaceComplexity: string;
}

export interface PlaybackPreset {
  algorithmKey: string;
  title: string;
  timeComplexity: string;
  spaceComplexity: string;
  defaultInput: { array: number[]; target?: number; windowSize?: number };
  code: string;
}

export const PLAYBACK_PRESETS: PlaybackPreset[] = [
  {
    algorithmKey: "binary-search",
    title: "Binary Search",
    timeComplexity: "O(log N)",
    spaceComplexity: "O(1)",
    defaultInput: { array: [2, 5, 8, 12, 16, 23, 38, 56, 72], target: 23 },
    code: `function binarySearch(nums, target) {
  let left = 0;
  let right = nums.length - 1;
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}`,
  },
  {
    algorithmKey: "bubble-sort",
    title: "Bubble Sort",
    timeComplexity: "O(N^2)",
    spaceComplexity: "O(1)",
    defaultInput: { array: [34, 12, 45, 9, 28, 17] },
    code: `function bubbleSort(arr) {
  for (let i = 0; i < arr.length - 1; i++) {
    for (let j = 0; j < arr.length - i - 1; j++) {
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
      }
    }
  }
  return arr;
}`,
  },
  {
    algorithmKey: "sliding-window",
    title: "Sliding Window Max Sum",
    timeComplexity: "O(N)",
    spaceComplexity: "O(1)",
    defaultInput: { array: [4, 2, 7, 1, 9, 3, 6], windowSize: 3 },
    code: `function maxWindowSum(nums, k) {
  let sum = 0;
  let best = -Infinity;
  for (let i = 0; i < nums.length; i++) {
    sum += nums[i];
    if (i >= k - 1) {
      best = Math.max(best, sum);
      sum -= nums[i - (k - 1)];
    }
  }
  return best;
}`,
  },
  {
    algorithmKey: "selection-sort",
    title: "Selection Sort",
    timeComplexity: "O(N^2)",
    spaceComplexity: "O(1)",
    defaultInput: { array: [29, 10, 14, 37, 13, 25, 18, 8] },
    code: `function selectionSort(arr) {
  for (let i = 0; i < arr.length - 1; i++) {
    let minIdx = i;
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[j] < arr[minIdx]) minIdx = j;
    }
    [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
  }
  return arr;
}`,
  },
  {
    algorithmKey: "insertion-sort",
    title: "Insertion Sort",
    timeComplexity: "O(N^2)",
    spaceComplexity: "O(1)",
    defaultInput: { array: [24, 9, 31, 15, 6, 28, 12, 19] },
    code: `function insertionSort(arr) {
  for (let i = 1; i < arr.length; i++) {
    let key = arr[i], j = i - 1;
    while (j >= 0 && arr[j] > key) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = key;
  }
  return arr;
}`,
  },
  {
    algorithmKey: "dfs-graph",
    title: "Depth-First Search (Graph)",
    timeComplexity: "O(V + E)",
    spaceComplexity: "O(V)",
    defaultInput: { array: [1, 12, 8, 7, 11, 5, 9, 3, 10, 2] },
    code: `function dfs(graph, node, visited = new Set()) {
  visited.add(node);
  for (const next of graph[node]) {
    if (!visited.has(next)) {
      dfs(graph, next, visited);
    }
  }
}`,
  },
  {
    algorithmKey: "bfs-graph",
    title: "Breadth-First Search (Graph)",
    timeComplexity: "O(V + E)",
    spaceComplexity: "O(V)",
    defaultInput: { array: [1, 12, 2, 8, 10, 7, 3, 11, 9, 5] },
    code: `function bfs(graph, start) {
  const queue = [start], visited = new Set([start]);
  while (queue.length > 0) {
    const node = queue.shift();
    for (const next of graph[node]) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
}`,
  },
];

export function generateExecutionTrace(input: {
  algorithmKey?: string;
  code?: string;
  inputData?: { array?: number[]; target?: number; windowSize?: number };
}): {
  algorithmKey: string;
  title: string;
  code: string;
  inputData: { array: number[]; target?: number; windowSize?: number };
  frames: TraceFrame[];
  metrics: TraceMetrics;
} {
  const key = input.algorithmKey?.trim() || "binary-search";
  const preset = PLAYBACK_PRESETS.find((p) => p.algorithmKey === key);

  if (key === "custom" && input.code?.trim()) {
    const arr = Array.isArray(input.inputData?.array)
      ? input.inputData!.array.slice(0, 20).map(Number)
      : [5, 2, 9, 1, 6];
    const frames: TraceFrame[] = [];
    let comparisons = 0;
    let swaps = 0;

    const record = (
      line: number,
      variables: Record<string, string | number | boolean | null> = {},
      arrayState: number[] = arr,
      highlightIndices: number[] = [],
      note = "Step executed",
    ) => {
      if (frames.length >= 80) return;
      frames.push({
        step: frames.length,
        line,
        variables,
        arrayState: [...arrayState],
        highlightIndices,
        comparisons,
        swaps,
        note,
      });
    };

    try {
      const ctx = vm.createContext({
        inputArray: [...arr],
        trace: (
          line: number,
          variables: Record<string, string | number | boolean | null> = {},
          state: number[] = arr,
          highlight: number[] = [],
          note = "Custom trace checkpoint",
        ) => {
          comparisons += 1;
          record(line, variables, state, highlight, note);
        },
      });
      vm.runInContext(`(function() {\n${input.code}\n})()`, ctx, { timeout: 350 });
    } catch (err) {
      record(
        1,
        { error: err instanceof Error ? err.message : "Runtime error" },
        arr,
        [],
        "Execution halted with error",
      );
    }

    if (frames.length === 0) {
      record(1, { length: arr.length }, arr, [], "Completed custom execution");
    }

    return {
      algorithmKey: "custom",
      title: "Custom Traced Script",
      code: input.code,
      inputData: { array: arr },
      frames,
      metrics: {
        totalSteps: frames.length,
        comparisons,
        swaps,
        timeComplexity: "Custom",
        spaceComplexity: "Custom",
      },
    };
  }

  const activePreset = preset ?? PLAYBACK_PRESETS[0];
  const rawArr = Array.isArray(input.inputData?.array) && input.inputData!.array.length > 0
    ? input.inputData!.array.slice(0, 16).map((n) => Number(n) || 0)
    : [...activePreset.defaultInput.array];
  const frames: TraceFrame[] = [];
  let comparisons = 0;
  let swaps = 0;

  if (activePreset.algorithmKey === "binary-search") {
    const sorted = [...rawArr].sort((a, b) => a - b);
    const target = Number(input.inputData?.target ?? activePreset.defaultInput.target ?? sorted[0]);
    let left = 0;
    let right = sorted.length - 1;

    frames.push({
      step: 0,
      line: 2,
      variables: { left, right, target, mid: null },
      arrayState: [...sorted],
      highlightIndices: [left, right],
      comparisons,
      swaps,
      note: `Initialize search bounds [${left}, ${right}] for target ${target}.`,
    });

    while (left <= right && frames.length < 60) {
      const mid = Math.floor((left + right) / 2);
      comparisons += 1;
      frames.push({
        step: frames.length,
        line: 5,
        variables: { left, right, mid, value: sorted[mid], target },
        arrayState: [...sorted],
        highlightIndices: [left, mid, right],
        comparisons,
        swaps,
        note: `Check middle index ${mid} (value ${sorted[mid]}) against target ${target}.`,
      });

      if (sorted[mid] === target) {
        frames.push({
          step: frames.length,
          line: 6,
          variables: { left, right, mid, foundIndex: mid, target },
          arrayState: [...sorted],
          highlightIndices: [mid],
          comparisons,
          swaps,
          note: `Target ${target} found at index ${mid}.`,
        });
        break;
      } else if (sorted[mid] < target) {
        left = mid + 1;
        frames.push({
          step: frames.length,
          line: 7,
          variables: { left, right, mid, target },
          arrayState: [...sorted],
          highlightIndices: [left, right].filter((i) => i < sorted.length),
          comparisons,
          swaps,
          note: `${sorted[mid]} < ${target}: move left pointer to ${left}.`,
        });
      } else {
        right = mid - 1;
        frames.push({
          step: frames.length,
          line: 8,
          variables: { left, right, mid, target },
          arrayState: [...sorted],
          highlightIndices: [left, right].filter((i) => i >= 0),
          comparisons,
          swaps,
          note: `${sorted[mid]} > ${target}: move right pointer to ${right}.`,
        });
      }
    }

    return {
      algorithmKey: activePreset.algorithmKey,
      title: activePreset.title,
      code: input.code?.trim() || activePreset.code,
      inputData: { array: sorted, target },
      frames,
      metrics: {
        totalSteps: frames.length,
        comparisons,
        swaps,
        timeComplexity: activePreset.timeComplexity,
        spaceComplexity: activePreset.spaceComplexity,
      },
    };
  }

  if (activePreset.algorithmKey === "bubble-sort") {
    const arr = [...rawArr];
    frames.push({
      step: 0,
      line: 1,
      variables: { i: 0, j: 0, length: arr.length },
      arrayState: [...arr],
      highlightIndices: [],
      comparisons,
      swaps,
      note: `Start Bubble Sort on ${arr.length} elements.`,
    });

    for (let i = 0; i < arr.length - 1 && frames.length < 70; i++) {
      for (let j = 0; j < arr.length - i - 1 && frames.length < 70; j++) {
        comparisons += 1;
        frames.push({
          step: frames.length,
          line: 4,
          variables: { i, j, leftVal: arr[j], rightVal: arr[j + 1] },
          arrayState: [...arr],
          highlightIndices: [j, j + 1],
          comparisons,
          swaps,
          note: `Compare index ${j} (${arr[j]}) and ${j + 1} (${arr[j + 1]}).`,
        });
        if (arr[j] > arr[j + 1]) {
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          swaps += 1;
          frames.push({
            step: frames.length,
            line: 5,
            variables: { i, j, swapped: `${arr[j + 1]} <-> ${arr[j]}` },
            arrayState: [...arr],
            highlightIndices: [j, j + 1],
            comparisons,
            swaps,
            note: `Swapped values at ${j} and ${j + 1}.`,
          });
        }
      }
    }

    frames.push({
      step: frames.length,
      line: 9,
      variables: { sorted: true },
      arrayState: [...arr],
      highlightIndices: arr.map((_, idx) => idx),
      comparisons,
      swaps,
      note: "Array fully sorted.",
    });

    return {
      algorithmKey: activePreset.algorithmKey,
      title: activePreset.title,
      code: input.code?.trim() || activePreset.code,
      inputData: { array: rawArr },
      frames,
      metrics: {
        totalSteps: frames.length,
        comparisons,
        swaps,
        timeComplexity: activePreset.timeComplexity,
        spaceComplexity: activePreset.spaceComplexity,
      },
    };
  }

  // Selection Sort
  if (activePreset.algorithmKey === "selection-sort") {
    const arr = [...rawArr];
    const sortedIndices: number[] = [];
    for (let i = 0; i < arr.length - 1 && frames.length < 75; i++) {
      let minIdx = i;
      for (let j = i + 1; j < arr.length && frames.length < 75; j++) {
        comparisons += 1;
        frames.push({
          step: frames.length,
          line: 5,
          variables: { i, minIdx, j, candidate: arr[j], currentMin: arr[minIdx] },
          arrayState: [...arr],
          highlightIndices: [minIdx, j],
          sortedIndices: [...sortedIndices],
          comparisons,
          swaps,
          note: `Compare arr[${j}] (${arr[j]}) with current min arr[${minIdx}] (${arr[minIdx]}).`,
        });
        if (arr[j] < arr[minIdx]) minIdx = j;
      }
      if (minIdx !== i) {
        [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
        swaps += 1;
      }
      sortedIndices.push(i);
      frames.push({
        step: frames.length,
        line: 7,
        variables: { i, minIdx, placed: arr[i] },
        arrayState: [...arr],
        highlightIndices: [i],
        sortedIndices: [...sortedIndices],
        comparisons,
        swaps,
        note: `Placed minimum value ${arr[i]} at sorted index ${i}.`,
      });
    }
    sortedIndices.push(arr.length - 1);
    frames.push({
      step: frames.length,
      line: 9,
      variables: { sorted: true },
      arrayState: [...arr],
      highlightIndices: [],
      sortedIndices,
      comparisons,
      swaps,
      note: "Selection Sort completed.",
    });
    return {
      algorithmKey: activePreset.algorithmKey,
      title: activePreset.title,
      code: input.code?.trim() || activePreset.code,
      inputData: { array: rawArr },
      frames,
      metrics: {
        totalSteps: frames.length,
        comparisons,
        swaps,
        timeComplexity: activePreset.timeComplexity,
        spaceComplexity: activePreset.spaceComplexity,
      },
    };
  }

  // Insertion Sort
  if (activePreset.algorithmKey === "insertion-sort") {
    const arr = [...rawArr];
    for (let i = 1; i < arr.length && frames.length < 75; i++) {
      const key = arr[i];
      let j = i - 1;
      const sortedPrefix = Array.from({ length: i }, (_, idx) => idx);
      frames.push({
        step: frames.length,
        line: 3,
        variables: { i, key, j },
        arrayState: [...arr],
        highlightIndices: [i],
        sortedIndices: sortedPrefix,
        comparisons,
        swaps,
        note: `Pick key = ${key} at index ${i} to insert into sorted prefix.`,
      });
      while (j >= 0 && arr[j] > key && frames.length < 75) {
        comparisons += 1;
        arr[j + 1] = arr[j];
        swaps += 1;
        frames.push({
          step: frames.length,
          line: 5,
          variables: { i, key, j, shifted: arr[j] },
          arrayState: [...arr],
          highlightIndices: [j, j + 1],
          sortedIndices: sortedPrefix,
          comparisons,
          swaps,
          note: `Shift arr[${j}] (${arr[j]}) right to index ${j + 1}.`,
        });
        j -= 1;
      }
      arr[j + 1] = key;
    }
    frames.push({
      step: frames.length,
      line: 9,
      variables: { sorted: true },
      arrayState: [...arr],
      highlightIndices: [],
      sortedIndices: arr.map((_, idx) => idx),
      comparisons,
      swaps,
      note: "Insertion Sort completed.",
    });
    return {
      algorithmKey: activePreset.algorithmKey,
      title: activePreset.title,
      code: input.code?.trim() || activePreset.code,
      inputData: { array: rawArr },
      frames,
      metrics: {
        totalSteps: frames.length,
        comparisons,
        swaps,
        timeComplexity: activePreset.timeComplexity,
        spaceComplexity: activePreset.spaceComplexity,
      },
    };
  }

  // DFS / BFS Graph Traversal
  if (
    activePreset.algorithmKey === "dfs-graph" ||
    activePreset.algorithmKey === "bfs-graph"
  ) {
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
    const isDfs = activePreset.algorithmKey === "dfs-graph";
    const visited: number[] = [];
    const visitedEdges: string[] = [];
    const seen = new Set<number>();

    const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

    if (isDfs) {
      const dfsWalk = (u: number, parent: number | null) => {
        seen.add(u);
        visited.push(u);
        if (parent !== null) visitedEdges.push(edgeKey(parent, u));
        comparisons += 1;
        frames.push({
          step: frames.length,
          line: 2,
          variables: { current: u, parent, visitedCount: visited.length },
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
          note: `DFS visit node ${u}${parent !== null ? ` from ${parent}` : " (start)"}.`,
        });
        for (const v of adj[u] ?? []) {
          if (!seen.has(v)) {
            dfsWalk(v, u);
          }
        }
      };
      dfsWalk(1, null);
    } else {
      const queue: Array<{ u: number; parent: number | null }> = [{ u: 1, parent: null }];
      seen.add(1);
      while (queue.length > 0) {
        const { u, parent } = queue.shift()!;
        visited.push(u);
        if (parent !== null) visitedEdges.push(edgeKey(parent, u));
        comparisons += 1;
        frames.push({
          step: frames.length,
          line: 4,
          variables: { current: u, queueSize: queue.length, visitedCount: visited.length },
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
          note: `BFS dequeue node ${u} and discover neighbors.`,
        });
        for (const v of adj[u] ?? []) {
          if (!seen.has(v)) {
            seen.add(v);
            queue.push({ u: v, parent: u });
          }
        }
      }
    }

    return {
      algorithmKey: activePreset.algorithmKey,
      title: activePreset.title,
      code: input.code?.trim() || activePreset.code,
      inputData: { array: visited },
      frames,
      metrics: {
        totalSteps: frames.length,
        comparisons,
        swaps,
        timeComplexity: activePreset.timeComplexity,
        spaceComplexity: activePreset.spaceComplexity,
      },
    };
  }

  // Sliding Window Max Sum
  const k = Math.max(1, Math.min(rawArr.length, Number(input.inputData?.windowSize ?? 3)));
  let sum = 0;
  let best = -Infinity;

  frames.push({
    step: 0,
    line: 2,
    variables: { k, sum: 0, best: null },
    arrayState: [...rawArr],
    highlightIndices: [],
    comparisons,
    swaps,
    note: `Initialize sliding window of size k = ${k}.`,
  });

  for (let i = 0; i < rawArr.length && frames.length < 60; i++) {
    sum += rawArr[i];
    const startIdx = Math.max(0, i - k + 1);
    const windowIndices = Array.from({ length: i - startIdx + 1 }, (_, off) => startIdx + off);

    frames.push({
      step: frames.length,
      line: 5,
      variables: { i, added: rawArr[i], sum, best: best === -Infinity ? null : best },
      arrayState: [...rawArr],
      highlightIndices: windowIndices,
      comparisons,
      swaps,
      note: `Add nums[${i}] (${rawArr[i]}) -> window sum = ${sum}.`,
    });

    if (i >= k - 1) {
      comparisons += 1;
      best = Math.max(best, sum);
      frames.push({
        step: frames.length,
        line: 7,
        variables: { i, windowSum: sum, best },
        arrayState: [...rawArr],
        highlightIndices: windowIndices,
        comparisons,
        swaps,
        note: `Window [${startIdx}..${i}] sum = ${sum}; best so far = ${best}.`,
      });
      sum -= rawArr[i - (k - 1)];
    }
  }

  return {
    algorithmKey: activePreset.algorithmKey,
    title: activePreset.title,
    code: input.code?.trim() || activePreset.code,
    inputData: { array: rawArr, windowSize: k },
    frames,
    metrics: {
      totalSteps: frames.length,
      comparisons,
      swaps,
      timeComplexity: activePreset.timeComplexity,
      spaceComplexity: activePreset.spaceComplexity,
    },
  };
}
