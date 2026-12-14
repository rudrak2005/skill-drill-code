import assert from "node:assert/strict";
import test from "node:test";

import {
  CodeExecutionService,
} from "../dist/modules/problems/code-execution.service.js";

const LANGUAGE_PROFILES = [
  {
    language: "CPP",
    judge0Id: 54,
    sourceCode: [
      "#include <bits/stdc++.h>",
      "using namespace std;",
      "int main() {",
      "  long long a, b;",
      "  cin >> a >> b;",
      "  cout << a + b << '\\n';",
      "  return 0;",
      "}",
    ].join("\n"),
  },
  {
    language: "PYTHON",
    judge0Id: 71,
    sourceCode: [
      "import sys",
      "data = sys.stdin.read().split()",
      "if len(data) >= 2:",
      "    print(int(data[0]) + int(data[1]))",
    ].join("\n"),
  },
  {
    language: "JAVASCRIPT",
    judge0Id: 63,
    sourceCode: [
      'const fs = require("fs");',
      'const data = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);',
      "if (data.length >= 2) {",
      "  console.log(data[0] + data[1]);",
      "}",
    ].join("\n"),
  },
  {
    language: "JAVA",
    judge0Id: 62,
    sourceCode: [
      "import java.util.Scanner;",
      "public class Main {",
      "  public static void main(String[] args) {",
      "    Scanner sc = new Scanner(System.in);",
      "    long a = sc.nextLong();",
      "    long b = sc.nextLong();",
      "    System.out.println(a + b);",
      "  }",
      "}",
    ].join("\n"),
  },
];

function jsonResponse(body) {
  return {
    ok: true,
    async text() {
      return JSON.stringify(body);
    },
  };
}

test("Run sends the correct Judge0 profile for all supported languages", async () => {
  const originalFetch = globalThis.fetch;
  const requestedLanguageIds = [];
  const submittedPayloads = [];

  const service = Object.create(CodeExecutionService.prototype);
  service.localArtifactCache = new Map();
  service.executeLocal = async () => null;

  // Avoid waiting for real polling intervals during this unit test.
  service.sleep = async () => {};

  // Mock the problem lookup while retaining the real execute/request logic.
  service.getPublishedProblem = async (slug) => ({
    id: "test-problem-id",
    slug,
    publishedVersion: {
      id: "test-version-id",
      timeLimitMs: 2000,
      memoryLimitMb: 128,
    },
  });

  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const method = init.method ?? "GET";

    if (method === "POST" && url.includes("/submissions?")) {
      const payload = JSON.parse(String(init.body));

      requestedLanguageIds.push(payload.language_id);
      submittedPayloads.push(payload);

      return jsonResponse({
        token: `mock-token-${payload.language_id}`,
      });
    }

    if (method === "GET" && url.includes("/submissions/")) {
      return jsonResponse({
        status: {
          id: 3,
          description: "Accepted",
        },
        stdout: Buffer.from("5\n", "utf8").toString("base64"),
        stderr: null,
        compile_output: null,
        message: null,
        time: "0.01",
        memory: 128,
      });
    }

    throw new Error(`Unexpected mocked Judge0 request: ${method} ${url}`);
  };

  try {
    for (const profile of LANGUAGE_PROFILES) {
      const result = await service.run("sum-two-values", {
        language: profile.language,
        sourceCode: profile.sourceCode,
        stdin: "2 3",
      });

      assert.equal(result.language, profile.language);
      assert.equal(result.verdict, "ACCEPTED");
      assert.equal(result.output, "5\n");
      assert.equal(result.executed, true);
    }

    assert.deepEqual(
      requestedLanguageIds,
      LANGUAGE_PROFILES.map((profile) => profile.judge0Id),
    );

    for (let index = 0; index < LANGUAGE_PROFILES.length; index += 1) {
      const profile = LANGUAGE_PROFILES[index];
      const payload = submittedPayloads[index];

      assert.equal(payload.language_id, profile.judge0Id);
      assert.equal(
        Buffer.from(payload.source_code, "base64").toString("utf8"),
        profile.sourceCode,
      );
      assert.equal(
        Buffer.from(payload.stdin, "base64").toString("utf8"),
        "2 3",
      );
      assert.equal(payload.cpu_time_limit, 2);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});