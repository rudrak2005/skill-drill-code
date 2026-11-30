"use client";

interface LeetCodeDiagramProps {
  chart: string;
  topicNames?: string[];
  title?: string;
}

type VisualKind =
  | "matrix"
  | "two_pointers"
  | "binary_search"
  | "linked_list"
  | "tree"
  | "graph"
  | "stack"
  | "queue"
  | "heap"
  | "intervals"
  | "dp1d"
  | "bits"
  | "hashing"
  | "array";

function detectVisualKind(
  topicNames: string[] = [],
  chart: string,
  title = "",
): VisualKind {
  const haystack = `${topicNames.join(" ")} ${title} ${chart}`.toLowerCase();

  if (
    haystack.includes("matrix") ||
    haystack.includes("grid") ||
    haystack.includes("2-d dp") ||
    haystack.includes("2d dp") ||
    haystack.includes("subgrid") ||
    haystack.includes("island")
  ) {
    return "matrix";
  }
  if (haystack.includes("linked list") || haystack.includes("coach")) {
    return "linked_list";
  }
  if (
    haystack.includes("tree") ||
    haystack.includes("bst") ||
    haystack.includes("trie") ||
    haystack.includes("subtree")
  ) {
    return "tree";
  }
  if (
    haystack.includes("graph") ||
    haystack.includes("bfs") ||
    haystack.includes("dfs") ||
    haystack.includes("topological") ||
    haystack.includes("shortest path")
  ) {
    return "graph";
  }
  if (haystack.includes("binary search") || haystack.includes("search space")) {
    return "binary_search";
  }
  if (haystack.includes("sliding window") || haystack.includes("two pointer")) {
    return "two_pointers";
  }
  if (haystack.includes("stack")) {
    return "stack";
  }
  if (haystack.includes("queue") || haystack.includes("deque")) {
    return "queue";
  }
  if (haystack.includes("heap") || haystack.includes("priority")) {
    return "heap";
  }
  if (haystack.includes("interval") || haystack.includes("sweep") || haystack.includes("geometry")) {
    return "intervals";
  }
  if (haystack.includes("1-d dp") || haystack.includes("dynamic programming")) {
    return "dp1d";
  }
  if (haystack.includes("bit")) {
    return "bits";
  }
  if (haystack.includes("hash")) {
    return "hashing";
  }
  return "array";
}

function MatrixSvg() {
  const rows = [
    ["1", "3", "1", "2"],
    ["1", "5", "1", "4"],
    ["4", "2", "1", "1"],
    ["2", "3", "6", "1"],
  ];
  const pathCells = new Set(["0,0", "0,1", "0,2", "1,2", "2,2", "2,3", "3,3"]);

  return (
    <svg viewBox="0 0 640 230" className="h-auto w-full max-w-[640px]" role="img" aria-label="2D Matrix Grid Diagram">
      <defs>
        <marker id="arr-blue" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
          <path d="M0,1 L7,4 L0,7 Z" fill="#3b82f6" />
        </marker>
      </defs>

      <text x="36" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        2D Grid / Matrix (r, c)
      </text>

      {[0, 1, 2, 3].map((c) => (
        <text key={`col-${c}`} x={106 + c * 52} y="44" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.55" fontFamily="monospace">
          c={c}
        </text>
      ))}

      {rows.map((row, r) => (
        <g key={`row-${r}`}>
          <text x="58" y={76 + r * 40} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.55" fontFamily="monospace">
            r={r}
          </text>
          {row.map((val, c) => {
            const onPath = pathCells.has(`${r},${c}`);
            const x = 80 + c * 52;
            const y = 52 + r * 40;
            return (
              <g key={`cell-${r}-${c}`}>
                <rect
                  x={x}
                  y={y}
                  width="48"
                  height="36"
                  rx="6"
                  fill={onPath ? "rgba(59,130,246,0.18)" : "rgba(148,163,184,0.10)"}
                  stroke={onPath ? "#3b82f6" : "rgba(148,163,184,0.45)"}
                  strokeWidth={onPath ? "2" : "1.2"}
                />
                <text
                  x={x + 24}
                  y={y + 22}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight={onPath ? "700" : "500"}
                  fill={onPath ? "#2563eb" : "currentColor"}
                  fontFamily="monospace"
                >
                  {val}
                </text>
              </g>
            );
          })}
        </g>
      ))}

      <rect x="330" y="56" width="275" height="148" rx="12" fill="rgba(148,163,184,0.08)" stroke="rgba(148,163,184,0.35)" />
      <text x="350" y="84" fontSize="12" fontWeight="700" fill="currentColor">
        Cell Transition Model
      </text>
      <text x="350" y="108" fontSize="11.5" fill="currentColor" opacity="0.8" fontFamily="monospace">
        state[r][c] = combine(
      </text>
      <text x="366" y="128" fontSize="11.5" fill="#3b82f6" fontFamily="monospace">
        state[r-1][c],  // from top
      </text>
      <text x="366" y="148" fontSize="11.5" fill="#10b981" fontFamily="monospace">
        state[r][c-1]   // from left
      </text>
      <text x="350" y="168" fontSize="11.5" fill="currentColor" opacity="0.8" fontFamily="monospace">
        )
      </text>
      <text x="350" y="190" fontSize="11" fill="currentColor" opacity="0.6">
        Highlighted cells show active traversal path
      </text>
    </svg>
  );
}

function HashingSvg() {
  const arr = ["4", "9", "4", "7", "9", "2"];
  const buckets = [
    { k: "4", v: "count: 2", hit: false },
    { k: "9", v: "count: 2", hit: false },
    { k: "7", v: "count: 1 (unique)", hit: true },
    { k: "2", v: "count: 1", hit: false },
  ];

  return (
    <svg viewBox="0 0 640 220" className="h-auto w-full max-w-[640px]" role="img" aria-label="Array and Hash Map Diagram">
      <text x="32" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        Input Array
      </text>
      {arr.map((val, idx) => {
        const x = 32 + idx * 62;
        const isHit = idx === 3;
        return (
          <g key={`a-${idx}`}>
            <text x={x + 28} y="42" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.55" fontFamily="monospace">
              [{idx}]
            </text>
            <rect
              x={x}
              y="48"
              width="56"
              height="38"
              rx="6"
              fill={isHit ? "rgba(16,185,129,0.18)" : "rgba(148,163,184,0.10)"}
              stroke={isHit ? "#10b981" : "rgba(148,163,184,0.45)"}
              strokeWidth={isHit ? "2" : "1.2"}
            />
            <text x={x + 28} y="72" textAnchor="middle" fontSize="14" fontWeight="700" fill={isHit ? "#059669" : "currentColor"} fontFamily="monospace">
              {val}
            </text>
          </g>
        );
      })}

      <text x="32" y="114" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        Hash Map (O(1) Lookup)
      </text>
      {buckets.map((b, idx) => {
        const y = 124 + idx * 22;
        return (
          <g key={`b-${idx}`}>
            <rect
              x="32"
              y={y}
              width="72"
              height="19"
              rx="4"
              fill={b.hit ? "rgba(16,185,129,0.18)" : "rgba(59,130,246,0.12)"}
              stroke={b.hit ? "#10b981" : "rgba(59,130,246,0.45)"}
            />
            <text x="68" y={y + 13} textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor" fontFamily="monospace">
              key: {b.k}
            </text>
            <line x1="104" y1={y + 9.5} x2="132" y2={y + 9.5} stroke="#3b82f6" strokeWidth="1.5" />
            <rect
              x="134"
              y={y}
              width="170"
              height="19"
              rx="4"
              fill={b.hit ? "rgba(16,185,129,0.14)" : "rgba(148,163,184,0.08)"}
              stroke={b.hit ? "#10b981" : "rgba(148,163,184,0.35)"}
            />
            <text x="219" y={y + 13} textAnchor="middle" fontSize="11" fill={b.hit ? "#059669" : "currentColor"} fontFamily="monospace">
              {b.v}
            </text>
          </g>
        );
      })}

      <rect x="336" y="124" width="272" height="84" rx="10" fill="rgba(16,185,129,0.08)" stroke="rgba(16,185,129,0.35)" />
      <text x="352" y="148" fontSize="12" fontWeight="700" fill="#059669">
        O(1) Average Hash Access
      </text>
      <text x="352" y="170" fontSize="11" fill="currentColor" opacity="0.8">
        Store seen keys / frequencies / prefix sums
      </text>
      <text x="352" y="188" fontSize="11" fill="currentColor" opacity="0.8">
        to avoid O(N^2) nested pair scans.
      </text>
    </svg>
  );
}

function ArraySvg() {
  const arr = ["2", "7", "11", "15", "3", "9"];
  return (
    <svg viewBox="0 0 640 165" className="h-auto w-full max-w-[640px]" role="img" aria-label="Array Diagram">
      <text x="32" y="26" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        Indexed Array Sequence
      </text>
      {arr.map((val, idx) => {
        const x = 32 + idx * 82;
        const active = idx === 0 || idx === 1;
        return (
          <g key={`arr-${idx}`}>
            <text x={x + 36} y="52" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.55" fontFamily="monospace">
              i={idx}
            </text>
            <rect
              x={x}
              y="60"
              width="72"
              height="46"
              rx="8"
              fill={active ? "rgba(59,130,246,0.18)" : "rgba(148,163,184,0.10)"}
              stroke={active ? "#3b82f6" : "rgba(148,163,184,0.45)"}
              strokeWidth={active ? "2" : "1.2"}
            />
            <text x={x + 36} y="88" textAnchor="middle" fontSize="15" fontWeight="700" fill={active ? "#2563eb" : "currentColor"} fontFamily="monospace">
              {val}
            </text>
          </g>
        );
      })}
      <text x="32" y="138" fontSize="11.5" fill="currentColor" opacity="0.75">
        Linear scan tracks running state across contiguous indices i = 0 .. N - 1.
      </text>
    </svg>
  );
}

function TwoPointersSvg() {
  const arr = ["3", "1", "4", "2", "5", "1", "6"];
  return (
    <svg viewBox="0 0 640 190" className="h-auto w-full max-w-[640px]" role="img" aria-label="Sliding Window and Two Pointers Diagram">
      <text x="32" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        Active Window / Two Pointers [L .. R]
      </text>
      <rect x="190" y="46" width="234" height="58" rx="10" fill="rgba(59,130,246,0.10)" stroke="#3b82f6" strokeDasharray="5 4" />
      {arr.map((val, idx) => {
        const x = 36 + idx * 78;
        const inWin = idx >= 2 && idx <= 4;
        return (
          <g key={`tp-${idx}`}>
            <rect
              x={x}
              y="54"
              width="68"
              height="42"
              rx="7"
              fill={inWin ? "rgba(59,130,246,0.20)" : "rgba(148,163,184,0.10)"}
              stroke={inWin ? "#3b82f6" : "rgba(148,163,184,0.45)"}
              strokeWidth={inWin ? "2" : "1.2"}
            />
            <text x={x + 34} y="80" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor" fontFamily="monospace">
              {val}
            </text>
          </g>
        );
      })}
      <text x="226" y="128" textAnchor="middle" fontSize="12" fontWeight="700" fill="#2563eb" fontFamily="monospace">
        ↑ L (shrink)
      </text>
      <text x="382" y="128" textAnchor="middle" fontSize="12" fontWeight="700" fill="#059669" fontFamily="monospace">
        ↑ R (expand)
      </text>
      <text x="32" y="164" fontSize="11.5" fill="currentColor" opacity="0.75">
        Expand R to include elements; advance L whenever window invariant is violated.
      </text>
    </svg>
  );
}

function BinarySearchSvg() {
  const arr = ["2", "5", "8", "12", "16", "23", "38"];
  return (
    <svg viewBox="0 0 640 190" className="h-auto w-full max-w-[640px]" role="img" aria-label="Binary Search Diagram">
      <text x="32" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        Monotonic Search Space (Sorted / Feasibility)
      </text>
      {arr.map((val, idx) => {
        const x = 36 + idx * 78;
        const isMid = idx === 3;
        const active = idx >= 3;
        return (
          <g key={`bs-${idx}`}>
            <rect
              x={x}
              y="48"
              width="68"
              height="42"
              rx="7"
              fill={isMid ? "rgba(245,158,11,0.22)" : active ? "rgba(59,130,246,0.14)" : "rgba(148,163,184,0.08)"}
              stroke={isMid ? "#f59e0b" : active ? "#3b82f6" : "rgba(148,163,184,0.35)"}
              strokeWidth={isMid ? "2" : "1.2"}
            />
            <text x={x + 34} y="74" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor" fontFamily="monospace">
              {val}
            </text>
          </g>
        );
      })}
      <text x="70" y="116" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="currentColor" opacity="0.7" fontFamily="monospace">
        low
      </text>
      <text x="304" y="116" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#d97706" fontFamily="monospace">
        ↑ mid
      </text>
      <text x="538" y="116" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#2563eb" fontFamily="monospace">
        high
      </text>
      <text x="32" y="156" fontSize="11.5" fill="currentColor" opacity="0.75">
        Halve the candidate range each step in O(log N) comparisons.
      </text>
    </svg>
  );
}

function LinkedListSvg() {
  const nodes = ["10", "24", "37", "51"];
  return (
    <svg viewBox="0 0 640 165" className="h-auto w-full max-w-[640px]" role="img" aria-label="Linked List Diagram">
      <text x="32" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        Singly / Doubly Linked Nodes
      </text>
      <text x="58" y="54" textAnchor="middle" fontSize="11" fontWeight="700" fill="#2563eb" fontFamily="monospace">
        head
      </text>
      {nodes.map((val, idx) => {
        const x = 32 + idx * 136;
        return (
          <g key={`ll-${idx}`}>
            <rect x={x} y="64" width="64" height="40" rx="6" fill="rgba(59,130,246,0.14)" stroke="#3b82f6" strokeWidth="1.5" />
            <rect x={x + 64} y="64" width="28" height="40" rx="6" fill="rgba(148,163,184,0.12)" stroke="#3b82f6" strokeWidth="1.5" />
            <text x={x + 32} y="89" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor" fontFamily="monospace">
              {val}
            </text>
            <circle cx={x + 78} cy="84" r="3.5" fill="#3b82f6" />
            <line x1={x + 92} y1="84" x2={x + 132} y2="84" stroke="#3b82f6" strokeWidth="1.8" />
            <polygon points={`${x + 132},84 ${x + 124},79 ${x + 124},89`} fill="#3b82f6" />
          </g>
        );
      })}
      <text x="585" y="89" fontSize="13" fontWeight="700" fill="currentColor" opacity="0.65" fontFamily="monospace">
        null
      </text>
      <text x="32" y="138" fontSize="11.5" fill="currentColor" opacity="0.75">
        Rewire next pointers in-place with O(1) extra space.
      </text>
    </svg>
  );
}

function TreeSvg() {
  const nodes = [
    { id: "10", x: 320, y: 46, root: true },
    { id: "5", x: 200, y: 108 },
    { id: "15", x: 440, y: 108 },
    { id: "2", x: 140, y: 170 },
    { id: "7", x: 260, y: 170 },
    { id: "12", x: 380, y: 170 },
    { id: "20", x: 500, y: 170 },
  ];
  const edges = [
    [320, 46, 200, 108],
    [320, 46, 440, 108],
    [200, 108, 140, 170],
    [200, 108, 260, 170],
    [440, 108, 380, 170],
    [440, 108, 500, 170],
  ];

  return (
    <svg viewBox="0 0 640 210" className="h-auto w-full max-w-[640px]" role="img" aria-label="Binary Tree Diagram">
      <text x="28" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        Hierarchical Tree / BST Structure
      </text>
      {edges.map(([x1, y1, x2, y2], idx) => (
        <line key={`e-${idx}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(148,163,184,0.6)" strokeWidth="2" />
      ))}
      {nodes.map((n, idx) => (
        <g key={`tn-${idx}`}>
          <circle
            cx={n.x}
            cy={n.y}
            r="20"
            fill={n.root ? "#3b82f6" : "rgba(59,130,246,0.16)"}
            stroke="#3b82f6"
            strokeWidth="2"
          />
          <text
            x={n.x}
            y={n.y + 5}
            textAnchor="middle"
            fontSize="13"
            fontWeight="700"
            fill={n.root ? "#ffffff" : "currentColor"}
            fontFamily="monospace"
          >
            {n.id}
          </text>
        </g>
      ))}
    </svg>
  );
}

function GraphSvg() {
  const nodes = [
    { id: "0", x: 120, y: 105, start: true },
    { id: "1", x: 250, y: 55 },
    { id: "2", x: 250, y: 155 },
    { id: "3", x: 400, y: 55 },
    { id: "4", x: 400, y: 155 },
    { id: "5", x: 520, y: 105, end: true },
  ];
  const edges = [
    [120, 105, 250, 55],
    [120, 105, 250, 155],
    [250, 55, 400, 55],
    [250, 55, 400, 155],
    [250, 155, 400, 155],
    [400, 55, 520, 105],
    [400, 155, 520, 105],
  ];

  return (
    <svg viewBox="0 0 640 205" className="h-auto w-full max-w-[640px]" role="img" aria-label="Graph Network Diagram">
      <text x="28" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        Graph Adjacency Network (BFS / DFS / Shortest Path)
      </text>
      {edges.map(([x1, y1, x2, y2], idx) => (
        <line key={`ge-${idx}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(148,163,184,0.65)" strokeWidth="2" />
      ))}
      {nodes.map((n, idx) => (
        <g key={`gn-${idx}`}>
          <circle
            cx={n.x}
            cy={n.y}
            r="20"
            fill={n.start ? "#3b82f6" : n.end ? "#10b981" : "rgba(59,130,246,0.16)"}
            stroke={n.end ? "#10b981" : "#3b82f6"}
            strokeWidth="2"
          />
          <text
            x={n.x}
            y={n.y + 5}
            textAnchor="middle"
            fontSize="13"
            fontWeight="700"
            fill={n.start || n.end ? "#ffffff" : "currentColor"}
            fontFamily="monospace"
          >
            {n.id}
          </text>
        </g>
      ))}
    </svg>
  );
}

function StackSvg() {
  const items = ["12", "8", "5", "2"];
  return (
    <svg viewBox="0 0 640 200" className="h-auto w-full max-w-[640px]" role="img" aria-label="Stack Diagram">
      <text x="32" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        LIFO / Monotonic Stack
      </text>
      <path d="M90,48 L90,174 L230,174 L230,48" fill="none" stroke="rgba(148,163,184,0.6)" strokeWidth="2.5" />
      {items.map((val, idx) => {
        const y = 60 + idx * 28;
        const top = idx === 0;
        return (
          <g key={`st-${idx}`}>
            <rect
              x="100"
              y={y}
              width="120"
              height="24"
              rx="5"
              fill={top ? "rgba(59,130,246,0.22)" : "rgba(148,163,184,0.12)"}
              stroke={top ? "#3b82f6" : "rgba(148,163,184,0.45)"}
            />
            <text x="160" y={y + 16} textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor" fontFamily="monospace">
              {val}
            </text>
          </g>
        );
      })}
      <text x="256" y="76" fontSize="12" fontWeight="700" fill="#2563eb" fontFamily="monospace">
        ← top (push / pop O(1))
      </text>
      <text x="256" y="114" fontSize="11.5" fill="currentColor" opacity="0.75">
        Pop elements that violate the monotonic invariant
      </text>
      <text x="256" y="134" fontSize="11.5" fill="currentColor" opacity="0.75">
        before pushing the current item.
      </text>
    </svg>
  );
}

function QueueSvg() {
  const items = ["10", "20", "30", "40"];
  return (
    <svg viewBox="0 0 640 165" className="h-auto w-full max-w-[640px]" role="img" aria-label="Queue and Deque Diagram">
      <text x="32" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        FIFO Queue / Monotonic Deque
      </text>
      <text x="58" y="88" fontSize="11.5" fontWeight="700" fill="#059669" fontFamily="monospace">
        pop ←
      </text>
      {items.map((val, idx) => {
        const x = 116 + idx * 92;
        return (
          <g key={`q-${idx}`}>
            <rect x={x} y="60" width="84" height="44" rx="7" fill="rgba(59,130,246,0.14)" stroke="#3b82f6" strokeWidth="1.5" />
            <text x={x + 42} y="87" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor" fontFamily="monospace">
              {val}
            </text>
          </g>
        );
      })}
      <text x="494" y="88" fontSize="11.5" fontWeight="700" fill="#2563eb" fontFamily="monospace">
        ← push
      </text>
      <text x="32" y="138" fontSize="11.5" fill="currentColor" opacity="0.75">
        O(1) amortized enqueue at rear and dequeue from front.
      </text>
    </svg>
  );
}

function IntervalsSvg() {
  return (
    <svg viewBox="0 0 640 190" className="h-auto w-full max-w-[640px]" role="img" aria-label="Intervals Timeline Diagram">
      <text x="32" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        Sorted Intervals & Sweep Timeline
      </text>
      <line x1="40" y1="142" x2="600" y2="142" stroke="rgba(148,163,184,0.6)" strokeWidth="1.5" />
      {[0, 2, 4, 6, 8, 10, 12].map((t, idx) => (
        <text key={`t-${t}`} x={60 + idx * 84} y="160" textAnchor="middle" fontSize="10.5" fill="currentColor" opacity="0.6" fontFamily="monospace">
          {t}
        </text>
      ))}
      <rect x="102" y="46" width="126" height="22" rx="6" fill="rgba(59,130,246,0.22)" stroke="#3b82f6" />
      <text x="165" y="61" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor" fontFamily="monospace">
        [1, 4]
      </text>
      <rect x="144" y="76" width="168" height="22" rx="6" fill="rgba(59,130,246,0.22)" stroke="#3b82f6" />
      <text x="228" y="91" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor" fontFamily="monospace">
        [2, 6]
      </text>
      <rect x="396" y="46" width="84" height="22" rx="6" fill="rgba(16,185,129,0.22)" stroke="#10b981" />
      <text x="438" y="61" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor" fontFamily="monospace">
        [8, 10]
      </text>
      <rect x="102" y="108" width="210" height="22" rx="6" fill="rgba(16,185,129,0.18)" stroke="#10b981" strokeDasharray="4 3" />
      <text x="207" y="123" textAnchor="middle" fontSize="11" fontWeight="700" fill="#059669" fontFamily="monospace">
        merged → [1, 6]
      </text>
    </svg>
  );
}

function Dp1dSvg() {
  const dp = ["1", "1", "2", "3", "5", "8"];
  return (
    <svg viewBox="0 0 640 185" className="h-auto w-full max-w-[640px]" role="img" aria-label="1D Dynamic Programming Table Diagram">
      <text x="32" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        1-D DP State Table & Transitions
      </text>
      {dp.map((val, idx) => {
        const x = 36 + idx * 92;
        const active = idx === 5;
        return (
          <g key={`dp-${idx}`}>
            <text x={x + 38} y="62" textAnchor="middle" fontSize="10.5" fill="currentColor" opacity="0.55" fontFamily="monospace">
              dp[{idx}]
            </text>
            <rect
              x={x}
              y="70"
              width="76"
              height="42"
              rx="7"
              fill={active ? "rgba(16,185,129,0.20)" : "rgba(59,130,246,0.12)"}
              stroke={active ? "#10b981" : "#3b82f6"}
              strokeWidth={active ? "2" : "1.3"}
            />
            <text x={x + 38} y="96" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor" fontFamily="monospace">
              {val}
            </text>
          </g>
        );
      })}
      <path d="M442,112 Q488,144 534,112" fill="none" stroke="#10b981" strokeWidth="1.8" />
      <path d="M350,112 Q442,156 534,112" fill="none" stroke="#3b82f6" strokeWidth="1.6" strokeDasharray="4 3" />
      <text x="32" y="166" fontSize="11.5" fill="currentColor" opacity="0.75">
        Each state dp[i] reuses already-computed subproblem results in O(1) per transition.
      </text>
    </svg>
  );
}

function BitsSvg() {
  const bits = ["0", "1", "0", "1", "1", "0", "0", "1"];
  return (
    <svg viewBox="0 0 640 165" className="h-auto w-full max-w-[640px]" role="img" aria-label="Bit Manipulation Diagram">
      <text x="32" y="24" fontSize="12" fontWeight="600" fill="currentColor" opacity="0.7">
        Bitwise Register (8-bit View)
      </text>
      {bits.map((b, idx) => {
        const x = 36 + idx * 68;
        const isSet = b === "1";
        return (
          <g key={`bit-${idx}`}>
            <text x={x + 28} y="48" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.55" fontFamily="monospace">
              b{7 - idx}
            </text>
            <rect
              x={x}
              y="56"
              width="56"
              height="44"
              rx="6"
              fill={isSet ? "rgba(59,130,246,0.20)" : "rgba(148,163,184,0.10)"}
              stroke={isSet ? "#3b82f6" : "rgba(148,163,184,0.45)"}
            />
            <text x={x + 28} y="83" textAnchor="middle" fontSize="15" fontWeight="700" fill={isSet ? "#2563eb" : "currentColor"} fontFamily="monospace">
              {b}
            </text>
          </g>
        );
      })}
      <text x="32" y="136" fontSize="11.5" fill="currentColor" opacity="0.75">
        Operate directly on bit positions using AND (&amp;), OR (|), XOR (^), and shifts (&lt;&lt;, &gt;&gt;).
      </text>
    </svg>
  );
}

export function LeetCodeDiagram({
  chart,
  topicNames = [],
  title = "",
}: LeetCodeDiagramProps) {
  const kind = detectVisualKind(topicNames, chart, title);

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-accent/25 bg-surface-muted/70">
      <div className="flex items-center justify-between border-b border-border/70 bg-surface-muted px-3.5 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">
          Visual Diagram
        </span>
      </div>
      <div className="flex justify-center overflow-x-auto bg-background/60 p-3 sm:p-4 text-foreground">
        {kind === "matrix" && <MatrixSvg />}
        {kind === "hashing" && <HashingSvg />}
        {kind === "two_pointers" && <TwoPointersSvg />}
        {kind === "binary_search" && <BinarySearchSvg />}
        {kind === "linked_list" && <LinkedListSvg />}
        {(kind === "tree" || kind === "heap") && <TreeSvg />}
        {kind === "graph" && <GraphSvg />}
        {kind === "stack" && <StackSvg />}
        {kind === "queue" && <QueueSvg />}
        {kind === "intervals" && <IntervalsSvg />}
        {kind === "dp1d" && <Dp1dSvg />}
        {kind === "bits" && <BitsSvg />}
        {kind === "array" && <ArraySvg />}
      </div>
    </div>
  );
}
