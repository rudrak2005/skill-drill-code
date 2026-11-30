import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProblemStatementRenderer } from "./problem-statement-renderer";

const sampleStatement = `### Problem Overview
A military relay receives long binary messages.

### Task & Requirements
- **Objective:** Longest common substring of two strings.
- **Target Complexity:** \`O((N + M) log min(N, M))\`.

### Visual Diagram
\`\`\`diagram
  Search Space: [ low ........... mid ........... high ]
                  |     discard half each step     |
\`\`\``;

describe("ProblemStatementRenderer", () => {
  it("renders markdown headings, bold, inline code, lists, and diagram blocks without raw markers", () => {
    const { container } = render(<ProblemStatementRenderer content={sampleStatement} />);

    expect(screen.getByRole("heading", { name: "Problem Overview" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Task & Requirements" })).toBeInTheDocument();
    expect(screen.getByText("Objective:")).toBeInTheDocument();
    expect(screen.getByText("O((N + M) log min(N, M))")).toBeInTheDocument();
    expect(screen.getAllByText("Visual Diagram")).toHaveLength(2);
    expect(container.textContent).not.toContain("###");
    expect(container.textContent).not.toContain("**");
    expect(container.textContent).not.toContain("```diagram");
  });

  it("renders mermaid diagram blocks as a LeetCode-style SVG Visual Diagram", () => {
    const mermaidStatement = `### Visual Diagram\n\`\`\`mermaid\nflowchart LR\n  A[Start] --> B[End]\n\`\`\``;
    const { container } = render(
      <ProblemStatementRenderer
        content={mermaidStatement}
        topics={[{ name: "Matrix & Grid" }]}
      />,
    );

    expect(screen.getAllByText("Visual Diagram")).toHaveLength(2);
    expect(container.querySelector("svg")).toBeInTheDocument();
    expect(container.textContent).not.toContain("```mermaid");
  });
});
