import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import type { ExecutionLanguage } from "@algoarenaai/execution-protocol";

export interface LanguageRuntimeProfile {
  language: ExecutionLanguage;
  displayName: string;
  enabled: boolean;
  sourceFileName: string;
  artifactFileName: string | null;
  compilerBinary: string | null;
  compileArgs: readonly string[];
  runtimeBinary: string;
  runtimeArgs: readonly string[];
  versionProbeArgs: readonly string[];
  defaultTimeLimitMs: number;
  defaultCompileTimeoutMs: number;
  defaultMemoryLimitMb: number;
  compileMemoryLimitMb: number;
  compileMaxProcesses: number;
  runtimeMaxProcesses: number;
}

export interface LanguageRegistryManifest {
  version: string;
  languages: LanguageRuntimeProfile[];
}

const currentDir = dirname(fileURLToPath(import.meta.url));
const registryPath = resolve(currentDir, "../registry.v1.json");
const parsedManifest = JSON.parse(
  readFileSync(registryPath, "utf8"),
) as LanguageRegistryManifest;

const PROFILE_MAP = new Map<ExecutionLanguage, LanguageRuntimeProfile>(
  parsedManifest.languages.map((profile) => [profile.language, profile]),
);

export const LANGUAGE_REGISTRY_VERSION = parsedManifest.version;

export function listLanguageProfiles(includeDisabled = false): LanguageRuntimeProfile[] {
  return includeDisabled
    ? [...parsedManifest.languages]
    : parsedManifest.languages.filter((p) => p.enabled);
}

export function getLanguageProfile(
  language: ExecutionLanguage,
): LanguageRuntimeProfile | undefined {
  return PROFILE_MAP.get(language);
}

export function isLanguageEnabled(language: ExecutionLanguage): boolean {
  return PROFILE_MAP.get(language)?.enabled === true;
}

export function resolveRuntimeArgs(
  profile: LanguageRuntimeProfile,
  memoryLimitMb: number,
): string[] {
  const safeMem = Math.max(16, Math.min(1024, Math.round(memoryLimitMb)));
  return profile.runtimeArgs.map((arg) =>
    arg.replace("{memoryLimitMb}", String(safeMem)),
  );
}

/**
 * Strips internal host/sandbox filesystem paths from compiler or runtime diagnostics.
 */
export function normalizeDiagnosticOutput(
  raw: string,
  workspacePath?: string,
): string {
  let cleaned = raw;
  if (workspacePath) {
    cleaned = cleaned.split(workspacePath).join("/sandbox");
  }
  cleaned = cleaned.replace(/\/tmp\/aaei-[A-Za-z0-9_-]+/g, "/sandbox");
  cleaned = cleaned.replace(/[A-Za-z]:\\[^\s:]+\\aaei-[^\s:]+/g, "/sandbox");
  return cleaned;
}
