import { spawn } from "node:child_process";
import { access, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PCH_BASE_DIR = join(tmpdir(), "algoarena-cpp-pch");
const pchPromises = new Map<string, Promise<string[]>>();

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function buildPchRoot(
  compiler: "g++" | "gcc",
  stdFlag: string,
  optFlag: string,
  timeoutMs: number,
): Promise<string[]> {
  if (compiler !== "g++") {
    return [];
  }

  const key = `${compiler}_${stdFlag}_${optFlag}`.replace(/[^a-zA-Z0-9_-]/g, "");
  const pchRoot = join(PCH_BASE_DIR, key);
  const bitsDir = join(pchRoot, "bits");
  const headerPath = join(bitsDir, "stdc++.h");
  const gchPath = `${headerPath}.gch`;

  try {
    await mkdir(bitsDir, { recursive: true });
    if (await fileExists(gchPath)) {
      return ["-I", pchRoot];
    }

    await writeFile(headerPath, "#include_next <bits/stdc++.h>\n", "utf8");

    const ok = await new Promise<boolean>((resolve) => {
      const child = spawn(
        compiler,
        [optFlag, stdFlag, "-x", "c++-header", headerPath, "-o", gchPath],
        {
          cwd: pchRoot,
          stdio: ["ignore", "ignore", "ignore"],
          windowsHide: true,
        },
      );

      const timer = setTimeout(() => {
        try {
          child.kill("SIGKILL");
        } catch {
          // Ignore kill errors.
        }
        resolve(false);
      }, timeoutMs);

      child.on("error", () => {
        clearTimeout(timer);
        resolve(false);
      });

      child.on("close", (code) => {
        clearTimeout(timer);
        resolve(code === 0);
      });
    });

    if (ok && (await fileExists(gchPath))) {
      return ["-I", pchRoot];
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Ensures a precompiled header (`bits/stdc++.h.gch`) exists in OS temp for the
 * given compiler standard and optimization flag, cutting C++ `<bits/stdc++.h>`
 * compile times from ~10-12s down to <500ms on subsequent runs.
 */
export function ensureCppPchArgs(
  compiler: "g++" | "gcc",
  stdFlag: string,
  optFlag: string,
  timeoutMs = 25_000,
): Promise<string[]> {
  if (compiler !== "g++") {
    return Promise.resolve([]);
  }
  const cacheKey = `${compiler}:${stdFlag}:${optFlag}`;
  const existing = pchPromises.get(cacheKey);
  if (existing) {
    return existing;
  }

  const created = buildPchRoot(compiler, stdFlag, optFlag, timeoutMs).then(
    (args) => {
      if (args.length === 0) {
        pchPromises.delete(cacheKey);
      }
      return args;
    },
  );
  pchPromises.set(cacheKey, created);
  return created;
}
