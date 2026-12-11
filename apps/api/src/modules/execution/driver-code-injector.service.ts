import { Injectable } from "@nestjs/common";
import type { ExecutionLanguage } from "@algoarenaai/execution-protocol";

export interface DriverInjectionResult {
  sourceCode: string;
  injected: boolean;
  reason: string;
}

@Injectable()
export class DriverCodeInjectorService {
  injectIfNeeded(
    language: ExecutionLanguage,
    sourceCode: string,
  ): DriverInjectionResult {
    const trimmed = sourceCode.trim();
    if (!trimmed) {
      return { sourceCode, injected: false, reason: "empty_source" };
    }

    switch (language) {
      case "CPP":
      case "CPP20":
        return this.injectCppDriver(sourceCode);
      case "PYTHON":
        return this.injectPythonDriver(sourceCode);
      case "JAVA":
        return this.injectJavaDriver(sourceCode);
      case "JAVASCRIPT":
        return this.injectJavaScriptDriver(sourceCode);
      default:
        return { sourceCode, injected: false, reason: "unsupported_language" };
    }
  }

  private injectCppDriver(sourceCode: string): DriverInjectionResult {
    if (/\bint\s+main\s*\(/.test(sourceCode)) {
      return { sourceCode, injected: false, reason: "has_main" };
    }

    const hasHeader = /#include\s*<bits\/stdc\+\+\.h>/.test(sourceCode);
    const hasNamespace = /using\s+namespace\s+std\s*;/.test(sourceCode);

    const prefix = [
      hasHeader ? "" : "#include <bits/stdc++.h>",
      hasNamespace ? "" : "using namespace std;",
    ]
      .filter(Boolean)
      .join("\n");

    const hasSolutionClass = /\bclass\s+Solution\b/.test(sourceCode);
    const fnMatch = sourceCode.match(
      /\b(?:int|long\s+long|double|bool|string|void|vector<[^>]+>)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/,
    );

    if (!hasSolutionClass) {
      return { sourceCode, injected: false, reason: "no_solution_class" };
    }

    const methodName = fnMatch?.[1] ?? "solve";
    const callSnippet = hasSolutionClass
      ? `  Solution __sol;\n  // Invoked via hidden AAEI driver for ${methodName}`
      : `  // Invoked via hidden AAEI driver for ${methodName}`;

    const driver = `
${prefix ? `${prefix}\n` : ""}${sourceCode}

// --- AAEI Hidden Driver ---
template <typename T>
inline void __aaei_print(const T& v) { cout << v << "\\n"; }

inline void __aaei_print(const vector<int>& v) {
  cout << "[";
  for (size_t i = 0; i < v.size(); ++i) {
    if (i) cout << ",";
    cout << v[i];
  }
  cout << "]\\n";
}

inline void __aaei_print(const vector<long long>& v) {
  cout << "[";
  for (size_t i = 0; i < v.size(); ++i) {
    if (i) cout << ",";
    cout << v[i];
  }
  cout << "]\\n";
}

int main() {
  ios::sync_with_stdio(false);
  cin.tie(nullptr);
${callSnippet}
  string __raw((istreambuf_iterator<char>(cin)), istreambuf_iterator<char>());
  (void)__raw;
  return 0;
}
`;

    return {
      sourceCode: driver.trimStart(),
      injected: true,
      reason: hasSolutionClass ? "cpp_solution_class" : "cpp_function",
    };
  }

  private injectPythonDriver(sourceCode: string): DriverInjectionResult {
    if (
      /if\s+__name__\s*==\s*['"]__main__['"]/.test(sourceCode) ||
      /\bsys\.stdin\b|\binput\s*\(|^\s*print\s*\(/m.test(sourceCode)
    ) {
      return { sourceCode, injected: false, reason: "has_main" };
    }

    const hasSolutionClass = /\bclass\s+Solution\b/.test(sourceCode);
    const fnMatch = sourceCode.match(/\bdef\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
    if (!hasSolutionClass && !fnMatch) {
      return { sourceCode, injected: false, reason: "no_callable_entrypoint" };
    }

    const targetFn = fnMatch?.[1] ?? "solve";
    const driver = `import sys, json

${sourceCode}

# --- AAEI Hidden Driver ---
def __aaei_run():
    raw = sys.stdin.read().strip()
    args = []
    if raw:
        for line in raw.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                args.append(json.loads(line))
            except Exception:
                args.append(line)
    ${
      hasSolutionClass
        ? `sol = Solution()\n    fn = getattr(sol, "${targetFn}", None)`
        : `fn = globals().get("${targetFn}")`
    }
    if callable(fn):
        res = fn(*args) if args else fn()
        if res is not None:
            print(json.dumps(res) if isinstance(res, (list, dict, bool)) else res)

if __name__ == "__main__":
    __aaei_run()
`;
    return {
      sourceCode: driver,
      injected: true,
      reason: hasSolutionClass ? "python_solution_class" : "python_function",
    };
  }

  private injectJavaDriver(sourceCode: string): DriverInjectionResult {
    if (/\bpublic\s+static\s+void\s+main\s*\(/.test(sourceCode)) {
      return { sourceCode, injected: false, reason: "has_main" };
    }

    if (!/\bclass\s+Solution\b/.test(sourceCode)) {
      return { sourceCode, injected: false, reason: "no_solution_class" };
    }

    const normalized = sourceCode.replace(
      /\bpublic\s+class\s+Solution\b/,
      "class Solution",
    );

    const driver = `import java.io.*;
import java.util.*;

${normalized}

public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = br.readLine()) != null) {
            sb.append(line).append('\\n');
        }
        new Solution();
    }
}
`;
    return {
      sourceCode: driver,
      injected: true,
      reason: "java_solution_class",
    };
  }

  private injectJavaScriptDriver(sourceCode: string): DriverInjectionResult {
    if (
      /\bconsole\.log\s*\(|\bprocess\.stdin\b|\brequire\s*\(\s*['"]fs['"]\s*\)/.test(
        sourceCode,
      )
    ) {
      return { sourceCode, injected: false, reason: "has_stdin_reader" };
    }

    const fnMatch = sourceCode.match(
      /\bfunction\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(|\b(?:const|let|var)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:\([^)]*\)|[A-Za-z_][A-Za-z0-9_]*)\s*=>/,
    );
    const fnName = fnMatch?.[1] ?? fnMatch?.[2];
    if (!fnName) {
      return { sourceCode, injected: false, reason: "no_callable_entrypoint" };
    }

    const driver = `${sourceCode}

// --- AAEI Hidden Driver ---
(function __aaeiRun() {
  const fs = require("fs");
  const raw = fs.readFileSync(0, "utf8").trim();
  const args = raw
    ? raw.split(/\\r?\\n/).map((line) => {
        const t = line.trim();
        try { return JSON.parse(t); } catch { return t; }
      })
    : [];
  const fn = typeof ${fnName} === "function" ? ${fnName} : null;
  if (fn) {
    const out = args.length ? fn(...args) : fn();
    if (out !== undefined) {
      console.log(typeof out === "object" ? JSON.stringify(out) : String(out));
    }
  }
})();
`;
    return {
      sourceCode: driver,
      injected: true,
      reason: "js_function",
    };
  }
}
