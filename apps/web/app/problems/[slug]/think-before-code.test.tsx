import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ThinkBeforeCode } from "./think-before-code";

describe("ThinkBeforeCode", () => {
  it("renders all eight planning prompts", () => {
    render(<ThinkBeforeCode problemSlug="sum-two-values" />);

    expect(screen.getByLabelText(/restate the problem/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/brute-force approach/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/bottleneck \/ possible improvement/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/optimal approach \/ pseudocode/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/pattern \/ data structure/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/time complexity/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/space complexity/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/edge cases/i)).toBeInTheDocument();
    expect(screen.getByText("0 of 8 sections started")).toBeInTheDocument();
  });

  it("tracks fields that have been started", () => {
    render(<ThinkBeforeCode problemSlug="sum-two-values" />);

    fireEvent.change(screen.getByLabelText(/restate the problem/i), {
      target: { value: "Find two distinct indices." },
    });

    expect(screen.getByText("1 of 8 sections started")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/edge cases/i), {
      target: { value: "Duplicates and no valid pair." },
    });

    expect(screen.getByText("2 of 8 sections started")).toBeInTheDocument();
  });

  it("can clear the planning notes", () => {
    render(<ThinkBeforeCode problemSlug="sum-two-values" />);

    const restatement = screen.getByLabelText(/restate the problem/i);
    fireEvent.change(restatement, { target: { value: "Temporary notes" } });
    expect(restatement).toHaveValue("Temporary notes");

    fireEvent.click(screen.getAllByRole("button", { name: "Clear notes" })[0]);

    expect(restatement).toHaveValue("");
    expect(screen.getByText("0 of 8 sections started")).toBeInTheDocument();
  });
});
