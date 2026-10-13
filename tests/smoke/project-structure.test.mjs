import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = process.cwd();

const requiredFiles = [
  "apps/web/app/layout.tsx",
  "apps/web/app/globals.css",
  "apps/web/app/loading.tsx",
  "apps/web/app/error.tsx",
  "apps/api/src/server.ts",
  "apps/api/src/app.ts",
  "apps/worker/src/index.ts",
  "packages/types/src/index.ts",
  "packages/config/src/index.ts",
  "packages/schemas/src/index.ts",
  "packages/ui/src/index.ts",
  ".env.example",
  ".github/workflows/ci.yml",
];

test("Day 01 foundation files exist and are non-empty", () => {
  for (const relativePath of requiredFiles) {
    const absolutePath = join(root, relativePath);
    assert.equal(existsSync(absolutePath), true, `${relativePath} is missing`);
    assert.ok(
      readFileSync(absolutePath, "utf8").trim().length > 0,
      `${relativePath} is empty`,
    );
  }
});

test("root workspace uses pnpm and the expected workspaces", () => {
  const packageJson = JSON.parse(
    readFileSync(join(root, "package.json"), "utf8"),
  );
  const workspace = readFileSync(join(root, "pnpm-workspace.yaml"), "utf8");

 assert.equal(packageJson.packageManager, "pnpm@10.0.0");
  assert.match(workspace, /apps\/\*/);
  assert.match(workspace, /packages\/\*/);
});
