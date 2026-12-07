import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PaginationControls } from "./pagination-controls";

describe("PaginationControls", () => {
  it("renders numbered pages, highlights active page, and triggers page change", () => {
    const onPageChange = vi.fn();
    render(
      <PaginationControls
        page={2}
        totalPages={7}
        totalItems={150}
        pageSize={24}
        onPageChange={onPageChange}
      />,
    );

    expect(screen.getByText("150")).toBeInTheDocument();
    const active = screen.getByRole("button", { name: "2" });
    expect(active).toHaveAttribute("aria-current", "page");

    fireEvent.click(screen.getByRole("button", { name: "Next →" }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole("button", { name: "← Previous" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });
});
