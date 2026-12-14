import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownRenderer } from "./markdown-renderer";

const intuitionSample = `**What the problem really wants**

You're given a long list of integer "votes" – one integer per ballot.
The list can be as long as 100000 items, so you can't afford to read it twice or to store a huge auxiliary array.
Your job is to identify the *candidate* (the integer that appears) who has **more than half** of all the votes.

---`;

describe("MarkdownRenderer", () => {
  it("renders bold, italic, horizontal rules, and powers of ten without raw markers", () => {
    const { container } = render(<MarkdownRenderer content={intuitionSample} />);

    expect(screen.getByText("What the problem really wants").tagName).toBe("STRONG");
    expect(screen.getByText("candidate").tagName).toBe("EM");
    expect(screen.getByText("more than half").tagName).toBe("STRONG");
    expect(container.querySelector("hr")).toBeInTheDocument();
    expect(container.textContent).not.toContain("**");
    expect(container.textContent).not.toContain("*candidate*");
    expect(container.textContent).not.toContain("---");
  });

  it("renders headings, lists, blockquotes, code blocks, tables, and safe links", () => {
    const sample = `### Approach
- Use \`Boyer-Moore\` voting
- See [reference](https://example.com/docs)

> Maintain a running candidate and count.

\`\`\`ts
let count = 0;
\`\`\`

| Metric | Value |
| --- | --- |
| Time | O(n) |`;

    const { container } = render(<MarkdownRenderer content={sample} />);

    expect(screen.getByRole("heading", { name: "Approach" })).toBeInTheDocument();
    expect(screen.getByText("Boyer-Moore").tagName).toBe("CODE");
    const link = screen.getByRole("link", { name: "reference" });
    expect(link).toHaveAttribute("href", "https://example.com/docs");
    expect(container.querySelector("blockquote")).toBeInTheDocument();
    expect(container.querySelector("pre code")).toHaveTextContent("let count = 0;");
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("O(n)")).toBeInTheDocument();
  });

  it("renders h5/h6 headings, strikethrough, and relative links", () => {
    const sample = `##### Edge Case
Avoid ~~brute force~~ and check [Two Sum](/problems/two-sum).`;

    const { container } = render(<MarkdownRenderer content={sample} />);

    expect(screen.getByRole("heading", { name: "Edge Case" })).toBeInTheDocument();
    expect(screen.getByText("brute force").tagName).toBe("DEL");
    expect(screen.getByRole("link", { name: "Two Sum" })).toHaveAttribute("href", "/problems/two-sum");
    expect(container.textContent).not.toContain("~~");
  });
});
