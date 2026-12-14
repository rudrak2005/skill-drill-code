import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

test("web shell uses SkillDrillCode metadata and Tailwind", () => {
  const root = process.cwd();
  const layout = readFileSync(join(root, "apps/web/app/layout.tsx"), "utf8");
  const css = readFileSync(join(root, "apps/web/app/globals.css"), "utf8");

  assert.match(layout, /SkillDrillCode/i);
  assert.match(css, /@import ["']tailwindcss["']/);
  assert.match(css, /--accent:\s*#[0-9a-fA-F]{6}/);
});


