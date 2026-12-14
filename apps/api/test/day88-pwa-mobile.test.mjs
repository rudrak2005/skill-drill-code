import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const WEB_ROOT = path.join(REPO_ROOT, "apps/web");

test("Day 88: PWA manifest, icon, and service worker exist with required capabilities", () => {
  const manifestPath = path.join(WEB_ROOT, "app/manifest.ts");
  const swPath = path.join(WEB_ROOT, "public/sw.js");
  const iconPath = path.join(WEB_ROOT, "public/icon.svg");

  assert.ok(fs.existsSync(manifestPath));
  assert.ok(fs.existsSync(swPath));
  assert.ok(fs.existsSync(iconPath));

  const manifestText = fs.readFileSync(manifestPath, "utf8");
  assert.ok(manifestText.includes("standalone"));
  assert.ok(manifestText.includes("/daily-challenge"));
  assert.ok(manifestText.includes("/problems"));
  assert.ok(manifestText.includes("/notifications"));
  assert.ok(manifestText.includes("/passport"));

  const swText = fs.readFileSync(swPath, "utf8");
  assert.ok(swText.includes("/offline"));
  assert.ok(swText.includes("push"));
  assert.ok(swText.includes("notificationclick"));
});

test("Day 88: Mobile PWA hub and offline shell pages exist", () => {
  assert.ok(fs.existsSync(path.join(WEB_ROOT, "app/mobile/page.tsx")));
  assert.ok(fs.existsSync(path.join(WEB_ROOT, "app/mobile/mobile-client.tsx")));
  assert.ok(fs.existsSync(path.join(WEB_ROOT, "app/offline/page.tsx")));
  assert.ok(fs.existsSync(path.join(WEB_ROOT, "components/pwa/pwa-registrar.tsx")));
});
