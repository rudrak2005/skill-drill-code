import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { createApp } from "../dist/app.js";

const config = {
  host: "127.0.0.1",
  port: 0,
  nodeEnv: "test",
  version: "0.1.0",
};

test("GET /api/v1/health returns the standard success envelope", async () => {
  const server = createServer(createApp(config));

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/health`,
    );
    assert.equal(response.status, 200);

    const body = await response.json();
    assert.equal(body.success, true);
    assert.equal(body.data.service, "api");
    assert.equal(body.data.status, "ok");
    assert.equal(body.error, null);
    assert.equal(typeof body.requestId, "string");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("unknown API routes return a typed 404 envelope", async () => {
  const server = createServer(createApp(config));

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/unknown`,
    );
    assert.equal(response.status, 404);

    const body = await response.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, "NOT_FOUND");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
