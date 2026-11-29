import { expect, test, type Page, type Route } from "@playwright/test";

type JobOperation = "run" | "submit";

type MockOptions = {
  rejectJobOperation?: JobOperation;
};

const problemSummary = {
  id: "e2e-problem-id",
  slug: "two-sum",
  title: "Two Sum",
  difficulty: "ROOKIE",
  publishedAt: "2026-01-01T00:00:00.000Z",
  tags: [{ slug: "arrays", name: "Arrays" }],
  topics: [{ slug: "arrays", name: "Arrays" }],
};

const publicProblem = {
  ...problemSummary,
  statement: "Given an array of integers, return the indices of two values that add up to the target.",
  inputFormat: "The input contains an integer array and a target.",
  outputFormat: "Return the two matching indices.",
  timeLimitMs: 1000,
  memoryLimitMb: 256,
  constraints: [{ label: "Array length", description: "2 to 10^4" }],
  examples: [
    {
      input: "nums = [2, 7, 11, 15], target = 9",
      output: "[0, 1]",
      explanation: "2 + 7 = 9.",
    },
  ],
};

async function fulfillJson(
  route: Route,
  payload: unknown,
  status = 200,
): Promise<void> {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(payload),
  });
}

function getApiPath(url: URL): string {
  const marker = "/api/v1";
  const markerIndex = url.pathname.indexOf(marker);
  if (markerIndex < 0) return url.pathname;
  return url.pathname.slice(markerIndex + marker.length).replace(/\/+$/, "") || "/";
}

async function installApiMocks(page: Page, options: MockOptions = {}) {
  let historyRequestCount = 0;

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const method = request.method().toUpperCase();
    const path = getApiPath(new URL(request.url()));

    if (method === "GET" && path === "/problems") {
      await fulfillJson(route, {
        success: true,
        data: {
          data: [problemSummary],
          pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        },
      });
      return;
    }

    if (method === "GET" && path === "/problems/two-sum") {
      await fulfillJson(route, { success: true, data: publicProblem });
      return;
    }

    if (method === "GET" && path === "/problems/two-sum/submissions") {
      historyRequestCount += 1;
      await fulfillJson(route, {
        success: true,
        data: {
          problem: {
            slug: "two-sum",
            title: "Two Sum",
            difficulty: "ROOKIE",
          },
          data: [],
          pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
        },
      });
      return;
    }

    if (method === "POST" && /\/problems\/two-sum\/solve-sessions$/.test(path)) {
      await fulfillJson(route, {
        success: true,
        data: { sessionId: "e2e-solve-session", solveSessionId: "e2e-solve-session" },
      });
      return;
    }

    if (method === "POST" && path.endsWith("/jobs")) {
      const operation = options.rejectJobOperation;
      if (operation) {
        await fulfillJson(
          route,
          { success: false, message: `Controlled E2E ${operation} request failure.` },
          503,
        );
        return;
      }

      // This suite intentionally does not execute code. Tests which exercise job
      // submission configure a deterministic error above instead of contacting a judge.
      await fulfillJson(route, { success: false, message: "No job mock configured." }, 503);
      return;
    }

    // Prevent tests from reaching a real API or external service by accident.
    await fulfillJson(
      route,
      { success: false, message: `Unmocked E2E API request: ${method} ${path}` },
      503,
    );
  });

  return { historyRequestCount: () => historyRequestCount };
}

test.describe("Day 30 â€” Phase 2 gate", () => {
  test("problem library opens the real workspace and requests submission history", async ({ page }) => {
    const api = await installApiMocks(page);

    await page.goto("/problems");
    const problemLink = page.getByRole("link", { name: /two sum/i }).first();
    await expect(problemLink).toBeVisible();
    await problemLink.click();

    await expect(page).toHaveURL(/\/problems\/two-sum\/?$/);
    await expect(page.getByRole("heading", { name: "Two Sum" })).toBeVisible();
    await expect(page.locator("#workspace-code")).toBeVisible();
    await expect(page.getByRole("button", { name: /run code/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /submit solution/i })).toBeVisible();
    await expect.poll(api.historyRequestCount).toBeGreaterThan(0);
  });

  test("Run interaction presents a clear error when the job API is unavailable", async ({ page }) => {
    await installApiMocks(page, { rejectJobOperation: "run" });
    await page.goto("/problems/two-sum");
    await expect(page.locator("#workspace-code")).toBeVisible();

    await page.getByRole("button", { name: /run code/i }).click();
    await expect(page.locator("p").filter({ hasText: /^Run request failed$/ })).toBeVisible();
    await expect(page.getByText(/controlled e2e run request failure/i)).toBeVisible();
  });

  test("Submit interaction presents a clear error when the job API is unavailable", async ({ page }) => {
    await installApiMocks(page, { rejectJobOperation: "submit" });
    await page.goto("/problems/two-sum");
    await expect(page.locator("#workspace-code")).toBeVisible();

    await page.getByRole("button", { name: /submit solution/i }).click();
    await expect(page.locator("p").filter({ hasText: /^Submission failed$/ })).toBeVisible();
    await expect(page.getByText(/controlled e2e submit request failure/i)).toBeVisible();
  });

  test("editor remains visible and within the viewport on a narrow screen", async ({ page }) => {
    await installApiMocks(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/problems/two-sum");

    const editor = page.locator("#workspace-code");
    await expect(editor).toBeVisible();
    const box = await editor.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(376);
    await expect(page.getByRole("button", { name: /run code/i })).toBeVisible();
  });

  test("daily challenge, contests, progress, and contest leaderboard routes resolve", async ({ page }) => {
    await installApiMocks(page);
    const paths = [
      "/daily-challenge",
      "/contests",
      "/progress",
      "/contests/e2e-contest/leaderboard",
    ];

    for (const path of paths) {
      const response = await page.goto(path);
      expect(response, `${path} should return a document response`).not.toBeNull();
      expect(response!.status(), `${path} should not be a 404/5xx route`).toBeLessThan(400);
    }
  });
});

