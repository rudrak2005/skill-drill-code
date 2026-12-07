import { BadRequestException, Injectable } from "@nestjs/common";
import {
  APPROVED_GITHUB_HOSTS,
  APPROVED_OPEN_SOURCE_LICENSES,
  SANDBOX_DEFAULTS,
} from "./engineering.constants.js";

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  canonicalUrl: string;
}

export function validateGitHubRepoUrl(rawUrl: string): ParsedGitHubRepo {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new BadRequestException("Invalid repository URL.");
  }

  if (parsed.protocol !== "https:") {
    throw new BadRequestException("Only HTTPS repository URLs are permitted.");
  }
  if (parsed.username || parsed.password) {
    throw new BadRequestException("Credentials in repository URL are forbidden.");
  }
  if (!APPROVED_GITHUB_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new BadRequestException("Only github.com repositories are permitted.");
  }

  const parts = parsed.pathname
    .replace(/\.git$/i, "")
    .split("/")
    .filter(Boolean);

  if (parts.length < 2) {
    throw new BadRequestException("Repository URL must include owner and repository name.");
  }

  const [owner, repo] = parts;
  const safeSegment = /^[A-Za-z0-9_.-]{1,100}$/;
  if (!safeSegment.test(owner) || !safeSegment.test(repo)) {
    throw new BadRequestException("Invalid GitHub owner or repository name.");
  }

  return {
    owner,
    repo,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
  };
}

export function detectBuildAndTestStack(fileNames: string[]): {
  buildSystem: string;
  testFramework: string;
} {
  const lower = new Set(fileNames.map((f) => f.toLowerCase()));
  if (lower.has("package.json")) {
    return { buildSystem: "npm/pnpm", testFramework: "node:test / vitest / jest" };
  }
  if (lower.has("pyproject.toml") || lower.has("requirements.txt") || lower.has("setup.py")) {
    return { buildSystem: "pip/poetry", testFramework: "pytest / unittest" };
  }
  if (lower.has("cargo.toml")) {
    return { buildSystem: "cargo", testFramework: "cargo test" };
  }
  if (lower.has("go.mod")) {
    return { buildSystem: "go modules", testFramework: "go test" };
  }
  return { buildSystem: "custom", testFramework: "custom" };
}

@Injectable()
export class EngineeringIngestionService {
  async inspectGitHubRepository(rawUrl: string, requestedCommitSha?: string) {
    const parsed = validateGitHubRepoUrl(rawUrl);
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "AlgoArenaAI-EngineeringLab",
    };
    const token = process.env.GITHUB_TOKEN?.trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const apiBase = (process.env.GITHUB_API_BASE_URL ?? "https://api.github.com").replace(/\/+$/, "");
    const repoResp = await fetch(`${apiBase}/repos/${parsed.owner}/${parsed.repo}`, {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });

    if (!repoResp.ok) {
      throw new BadRequestException(
        `GitHub repository lookup failed with status ${repoResp.status}.`,
      );
    }

    const repoData = (await repoResp.json()) as {
      full_name?: string;
      description?: string;
      language?: string;
      default_branch?: string;
      private?: boolean;
      license?: { spdx_id?: string; name?: string } | null;
      html_url?: string;
      size?: number;
    };

    if (repoData.private) {
      throw new BadRequestException(
        "Private GitHub repositories require explicit administrator OAuth/installation authorization.",
      );
    }

    const sizeKb = repoData.size ?? 0;
    if (sizeKb * 1024 > SANDBOX_DEFAULTS.maxArchiveBytes * 5) {
      throw new BadRequestException(
        "Repository exceeds configured maximum archive size policy.",
      );
    }

    const licenseId = repoData.license?.spdx_id ?? "UNKNOWN";
    const licenseApproved = APPROVED_OPEN_SOURCE_LICENSES.has(licenseId);

    const branch = repoData.default_branch ?? "main";
    let pinnedCommitSha = requestedCommitSha?.trim() || "";
    if (!pinnedCommitSha) {
      const commitResp = await fetch(
        `${apiBase}/repos/${parsed.owner}/${parsed.repo}/commits/${encodeURIComponent(branch)}`,
        {
          headers,
          redirect: "error",
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (commitResp.ok) {
        const commitData = (await commitResp.json()) as { sha?: string };
        pinnedCommitSha = commitData.sha ?? "";
      }
    }

    if (pinnedCommitSha && !/^[0-9a-f]{7,64}$/i.test(pinnedCommitSha)) {
      throw new BadRequestException("Invalid commit SHA format.");
    }

    let rootFiles: string[] = [];
    const contentsResp = await fetch(
      `${apiBase}/repos/${parsed.owner}/${parsed.repo}/contents?ref=${encodeURIComponent(pinnedCommitSha || branch)}`,
      {
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (contentsResp.ok) {
      const items = (await contentsResp.json()) as Array<{ name?: string }>;
      if (Array.isArray(items)) {
        rootFiles = items.map((i) => i.name ?? "").filter(Boolean);
      }
    }

    const stack = detectBuildAndTestStack(rootFiles);

    return {
      sourceType: "GITHUB" as const,
      sourceUrl: parsed.canonicalUrl,
      owner: parsed.owner,
      repoName: parsed.repo,
      description: repoData.description ?? "",
      language: (repoData.language ?? "unknown").toLowerCase(),
      defaultBranch: branch,
      commitSha: pinnedCommitSha || "UNRESOLVED",
      licenseId,
      licenseApproved,
      attribution: `${repoData.full_name ?? `${parsed.owner}/${parsed.repo}`} (${licenseId})`,
      buildSystem: stack.buildSystem,
      testFramework: stack.testFramework,
      rootFiles,
      validationStatus: licenseApproved && Boolean(pinnedCommitSha) ? "VERIFIED" : "NEEDS_REVIEW",
    };
  }

  prepareSweBenchTask(input: {
    instanceId: string;
    repo: string;
    baseCommit: string;
    problemStatement: string;
    patch?: string;
    testPatch?: string;
    licenseId?: string;
  }) {
    if (!/^[A-Za-z0-9_.-]+__[A-Za-z0-9_.-]+-\d+$/.test(input.instanceId.trim())) {
      throw new BadRequestException(
        "Invalid SWE-bench instance_id format (expected e.g. django__django-11099).",
      );
    }
    if (!/^[0-9a-f]{7,64}$/i.test(input.baseCommit.trim())) {
      throw new BadRequestException("Invalid SWE-bench base_commit SHA.");
    }

    const [owner, repoName] = input.repo.split("/");
    return {
      sourceType: "SWE_BENCH" as const,
      datasetId: input.instanceId.trim(),
      sourceUrl: `https://github.com/${input.repo}`,
      owner: owner ?? "swe-bench",
      repoName: repoName ?? input.repo,
      baseCommitSha: input.baseCommit.trim(),
      commitSha: input.baseCommit.trim(),
      licenseId: input.licenseId?.trim() || "MIT",
      attribution: `SWE-bench (${input.instanceId.trim()})`,
      problemStatement: input.problemStatement.trim(),
      hiddenReferencePatch: input.patch ?? "",
      hiddenTestPatch: input.testPatch ?? "",
      resourcePolicy: {
        maxMemoryMb: SANDBOX_DEFAULTS.memoryLimitMb,
        timeoutSeconds: 60,
        networkDisabled: true,
      },
    };
  }

  prepareBugsInPyTask(input: {
    project: string;
    bugId: string;
    buggyCommit: string;
    fixedCommit?: string;
    testCommand?: string;
    summary: string;
  }) {
    if (!/^[A-Za-z0-9_.-]{1,80}$/.test(input.project.trim())) {
      throw new BadRequestException("Invalid BugsInPy project name.");
    }
    if (!/^\d+$/.test(input.bugId.trim())) {
      throw new BadRequestException("BugsInPy bugId must be numeric.");
    }
    if (!/^[0-9a-f]{7,64}$/i.test(input.buggyCommit.trim())) {
      throw new BadRequestException("Invalid BugsInPy buggyCommit SHA.");
    }

    return {
      sourceType: "BUGSINPY" as const,
      datasetId: `${input.project.trim()}#${input.bugId.trim()}`,
      sourceUrl: "https://github.com/soarsmu/BugsInPy",
      owner: input.project.trim(),
      repoName: input.project.trim(),
      baseCommitSha: input.buggyCommit.trim(),
      commitSha: input.buggyCommit.trim(),
      fixedCommitSha: input.fixedCommit?.trim() || null,
      licenseId: "MIT",
      attribution: `BugsInPy: ${input.project.trim()} bug #${input.bugId.trim()}`,
      testCommand: input.testCommand?.trim() || "pytest",
      summary: input.summary.trim(),
    };
  }
}
