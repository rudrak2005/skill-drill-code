import { describe, expect, it } from "vitest";
import {
  parseSimulationExample,
  splitInputLines,
  splitReadableParagraphs,
} from "./simulation-example-parser";

describe("parseSimulationExample", () => {
  it("extracts multi-line stdin and output for array problems", () => {
    const parsed = parseSimulationExample(
      "N=5, C=10, weights = 4 3 5 2 6 -> 3 (trip1: 4+3, trip2: 5+2, trip3: 6)",
      "Line 1: N and C. Line 2: N integers, the group weights in queue order.",
    );

    expect(parsed.sampleInput).toBe("5 10\n4 3 5 2 6");
    expect(parsed.sampleOutput).toBe("3");
    expect(parsed.explanation).toBe("trip1: 4+3, trip2: 5+2, trip3: 6");
  });

  it("extracts single-line stdin for scalar problems", () => {
    const parsed = parseSimulationExample(
      "g=5, r=3, t=6 -> 2",
      "One line: g, r and t.",
    );

    expect(parsed.sampleInput).toBe("5 3 6");
    expect(parsed.sampleOutput).toBe("2");
    expect(parsed.explanation).toBeNull();
  });

  it("extracts string stdin cleanly", () => {
    const parsed = parseSimulationExample(
      "S = aabbca -> a2b2ca (runs aa, bb, c, a)",
      "One string S of lowercase letters, length N.",
    );

    expect(parsed.sampleInput).toBe("aabbca");
    expect(parsed.sampleOutput).toBe("a2b2ca");
  });
});

describe("readability helpers", () => {
  it("splits dense statements into 2-sentence paragraphs", () => {
    const paras = splitReadableParagraphs(
      "First sentence. Second sentence. Third sentence. Fourth sentence.",
    );
    expect(paras).toEqual([
      "First sentence. Second sentence.",
      "Third sentence. Fourth sentence.",
    ]);
  });

  it("splits Line 1 / Line 2 format descriptions", () => {
    const lines = splitInputLines(
      "Line 1: N and C. Line 2: N integers, the group weights.",
    );
    expect(lines).toEqual([
      "Line 1: N and C.",
      "Line 2: N integers, the group weights.",
    ]);
  });
});
