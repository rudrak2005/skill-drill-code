import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "./tabs";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

describe("Tabs", () => {
  it("changes content when a tab is selected", async () => {
    const user = userEvent.setup();

    render(
      <Tabs defaultValue="description" ariaLabel="Problem sections">
        <TabsList>
          <TabsTrigger value="description">Description</TabsTrigger>
          <TabsTrigger value="editorial">Editorial</TabsTrigger>
        </TabsList>

        <TabsContent value="description">
          Problem statement content
        </TabsContent>

        <TabsContent value="editorial">
          Editorial content
        </TabsContent>
      </Tabs>,
    );

    expect(
      screen.getByRole("tabpanel"),
    ).toHaveTextContent("Problem statement content");

    await user.click(screen.getByRole("tab", { name: "Editorial" }));

    expect(
      screen.getByRole("tabpanel"),
    ).toHaveTextContent("Editorial content");

    expect(
      screen.getByRole("tab", { name: "Editorial" }),
    ).toHaveAttribute("aria-selected", "true");
  });

  it("supports arrow-key navigation", async () => {
    const user = userEvent.setup();

    render(
      <Tabs defaultValue="description" ariaLabel="Problem sections">
        <TabsList>
          <TabsTrigger value="description">Description</TabsTrigger>
          <TabsTrigger value="editorial">Editorial</TabsTrigger>
          <TabsTrigger value="solutions">Solutions</TabsTrigger>
        </TabsList>

        <TabsContent value="description">Problem statement</TabsContent>
        <TabsContent value="editorial">Editorial content</TabsContent>
        <TabsContent value="solutions">Solutions content</TabsContent>
      </Tabs>,
    );

    const descriptionTab = screen.getByRole("tab", {
      name: "Description",
    });

    descriptionTab.focus();
    await user.keyboard("{ArrowRight}");

    expect(
      screen.getByRole("tab", { name: "Editorial" }),
    ).toHaveFocus();

    expect(
      screen.getByRole("tab", { name: "Editorial" }),
    ).toHaveAttribute("aria-selected", "true");
  });
});