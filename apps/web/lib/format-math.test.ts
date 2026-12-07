import { describe, expect, it } from "vitest";
import { formatPowersOfTen } from "./format-math";

describe("formatPowersOfTen", () => {
  it("converts long zero strings and caret powers into clean superscripts", () => {
    expect(formatPowersOfTen("1 <= N <= 100000; 1 <= C <= 1000000000")).toBe(
      "1 <= N <= 10⁵; 1 <= C <= 10⁹",
    );
    expect(formatPowersOfTen("0 <= t <= 1000000000000000000")).toBe(
      "0 <= t <= 10¹⁸",
    );
    expect(formatPowersOfTen("up to 10^18 steps and 10^9 items")).toBe(
      "up to 10¹⁸ steps and 10⁹ items",
    );
    expect(formatPowersOfTen("small numbers 10, 100, 1000 stay as-is")).toBe(
      "small numbers 10, 100, 1000 stay as-is",
    );
  });
});
