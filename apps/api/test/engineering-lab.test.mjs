import assert from "node:assert/strict";
import test from "node:test";

import {
  buildHardenedDockerArgs,
  calculateRubricScore,
  EngineeringSandboxService,
  sanitizeWorkspacePath,
} from "../dist/modules/engineering/engineering-sandbox.service.js";
import {
  detectBuildAndTestStack,
  EngineeringIngestionService,
  validateGitHubRepoUrl,
} from "../dist/modules/engineering/engineering-ingestion.service.js";
import { INITIAL_ENGINEERING_CHALLENGES } from "../dist/modules/engineering/engineering-seed-challenges.js";

test("Engineering Lab: 12 real-world executable sample challenges are defined with public & hidden tests", () => {
  assert.ok(INITIAL_ENGINEERING_CHALLENGES.length >= 12);
  for (const ch of INITIAL_ENGINEERING_CHALLENGES) {
    assert.ok(ch.slug.length > 0);
    assert.ok(ch.baselineFiles.length >= 1);
    assert.ok(ch.publicTests.length >= 1);
    assert.ok(ch.hiddenTests.length >= 1);
    assert.ok(ch.referencePatch.length > 0);
  }
});

test("Sandbox Security: sanitizeWorkspacePath blocks path traversal and absolute paths", () => {
  assert.equal(sanitizeWorkspacePath("src/cart.js"), "src/cart.js");
  assert.throws(() => sanitizeWorkspacePath("../../etc/passwd"));
  assert.throws(() => sanitizeWorkspacePath("C:\\Windows\\System32\\cmd.exe"));
  assert.throws(() => sanitizeWorkspacePath(".."));
});

test("Sandbox Security: buildHardenedDockerArgs enforces network=none, cap-drop=ALL, read-only, non-root, and resource caps", () => {
  const args = buildHardenedDockerArgs({
    image: "node:22-alpine",
    workspaceDir: "/tmp/eng-lab-test",
    memoryLimitMb: 256,
    cpuLimit: "1.0",
    pidsLimit: 64,
    command: ["node", "/workspace/__runner.mjs"],
  });

  assert.ok(args.includes("--network=none"));
  assert.ok(args.includes("--cap-drop=ALL"));
  assert.ok(args.includes("--security-opt=no-new-privileges:true"));
  assert.ok(args.includes("--read-only"));
  assert.ok(args.includes("--user=65534:65534"));
  assert.ok(args.includes("--memory=256m"));
  assert.ok(args.includes("--pids-limit=64"));
  assert.ok(!args.some((a) => a.includes("docker.sock")));
});

test("Sandbox Fail-Safe: refuses host execution when SANDBOX_PROVIDER is not docker", async () => {
  const prev = process.env.SANDBOX_PROVIDER;
  process.env.SANDBOX_PROVIDER = "none";
  try {
    const sandbox = new EngineeringSandboxService();
    const status = await sandbox.getSandboxStatus();
    assert.equal(status.enabled, false);
    assert.equal(status.provider, "none");

    await assert.rejects(() =>
      sandbox.runTestsInSandbox({
        language: "javascript",
        files: [{ path: "src/a.js", language: "javascript", content: "export const x = 1;" }],
        tests: [{ id: "t1", name: "t1", description: "t1", runner: "node-assert", testCode: "assert.equal(1,1);" }],
      }),
    );
  } finally {
    if (prev === undefined) delete process.env.SANDBOX_PROVIDER;
    else process.env.SANDBOX_PROVIDER = prev;
  }
});

test("Repository Ingestion: validateGitHubRepoUrl blocks SSRF, private IPs, credentials, and non-GitHub hosts", () => {
  const valid = validateGitHubRepoUrl("https://github.com/expressjs/express.git");
  assert.equal(valid.owner, "expressjs");
  assert.equal(valid.repo, "express");
  assert.equal(valid.canonicalUrl, "https://github.com/expressjs/express");

  assert.throws(() => validateGitHubRepoUrl("http://github.com/expressjs/express"));
  assert.throws(() => validateGitHubRepoUrl("https://127.0.0.1/admin/repo"));
  assert.throws(() => validateGitHubRepoUrl("https://169.254.169.254/latest/meta-data"));
  assert.throws(() => validateGitHubRepoUrl("https://user:pass@github.com/expressjs/express"));
  assert.throws(() => validateGitHubRepoUrl("https://evil.example.com/a/b"));
});

test("Repository Ingestion: SWE-bench & BugsInPy adapters validate identifiers and isolate hidden patches", () => {
  const ingestion = new EngineeringIngestionService();
  const swe = ingestion.prepareSweBenchTask({
    instanceId: "django__django-11099",
    repo: "django/django",
    baseCommit: "abcdef1234567",
    problemStatement: "UsernameValidator allows trailing newline",
    patch: "diff --git ...",
    testPatch: "diff --git test ...",
  });
  assert.equal(swe.datasetId, "django__django-11099");
  assert.equal(swe.resourcePolicy.networkDisabled, true);

  assert.throws(() =>
    ingestion.prepareSweBenchTask({
      instanceId: "invalid-id",
      repo: "django/django",
      baseCommit: "abcdef1234567",
      problemStatement: "bad",
    }),
  );

  const bip = ingestion.prepareBugsInPyTask({
    project: "pandas",
    bugId: "42",
    buggyCommit: "1234567abcdef",
    summary: "Fix NaN handling",
  });
  assert.equal(bip.datasetId, "pandas#42");
});

test("Repository Ingestion: detectBuildAndTestStack identifies Node, Python, Go, and Rust stacks", () => {
  assert.equal(detectBuildAndTestStack(["package.json", "src/index.ts"]).buildSystem, "npm/pnpm");
  assert.equal(detectBuildAndTestStack(["pyproject.toml"]).buildSystem, "pip/poetry");
  assert.equal(detectBuildAndTestStack(["go.mod"]).buildSystem, "go modules");
  assert.equal(detectBuildAndTestStack(["Cargo.toml"]).buildSystem, "cargo");
});

test("Evaluation Rubric: calculateRubricScore computes deterministic 0-100 breakdown", () => {
  const full = calculateRubricScore({
    passedPublic: 2,
    totalPublic: 2,
    passedHidden: 2,
    totalHidden: 2,
    hasExplanation: true,
    explanationLength: 160,
    changedFilesCount: 1,
    aiCallsCount: 1,
    aiPolicy: "ASSISTED",
  });
  assert.ok(full.totalScore >= 95 && full.totalScore <= 100);

  const zero = calculateRubricScore({
    passedPublic: 0,
    totalPublic: 2,
    passedHidden: 0,
    totalHidden: 2,
    hasExplanation: false,
    explanationLength: 0,
    changedFilesCount: 0,
    aiCallsCount: 0,
    aiPolicy: "ASSISTED",
  });
  assert.equal(zero.totalScore, 5); // base structure weight only
});
