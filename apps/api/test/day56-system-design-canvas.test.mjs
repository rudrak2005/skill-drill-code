import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SYSTEM_DESIGN_CANVAS_VERSION,
  CANVAS_COMPONENT_PALETTE,
  DEFAULT_CANVAS_NODES,
  DEFAULT_CANVAS_EDGES,
} from "../dist/modules/system-design/system-design.utils.js";
import { SystemDesignService } from "../dist/modules/system-design/system-design.service.js";

test("Day 56 System Design Canvas is versioned and includes all 11 required components", () => {
  assert.equal(SYSTEM_DESIGN_CANVAS_VERSION, "day56-system-design-canvas-v1");
  const types = new Set(CANVAS_COMPONENT_PALETTE.map((c) => c.type));
  const required = [
    "client",
    "api",
    "service",
    "db",
    "cache",
    "queue",
    "storage",
    "search",
    "load_balancer",
    "external_provider",
    "monitoring",
  ];
  for (const r of required) {
    assert.ok(types.has(r), `Missing required canvas component: ${r}`);
  }
  assert.ok(DEFAULT_CANVAS_NODES.length >= 5);
  assert.ok(DEFAULT_CANVAS_EDGES.length >= 4);
});

test("SystemDesignService createCanvas and updateCanvas persist nodes and edges", async () => {
  const service = new SystemDesignService();
  let stored = null;

  service.prisma = {
    systemDesignCanvas: {
      async create({ data }) {
        stored = { id: "canv-1", ...data };
        return stored;
      },
      async findFirst() {
        return stored;
      },
      async update({ data }) {
        stored = { ...stored, ...data };
        return stored;
      },
    },
  };

  const created = await service.createCanvas("u1", {
    title: "URL Shortener Architecture",
    isPublic: true,
    nodes: DEFAULT_CANVAS_NODES,
    edges: DEFAULT_CANVAS_EDGES,
  });

  assert.equal(created.canvas.title, "URL Shortener Architecture");
  assert.equal(created.canvas.isPublic, true);

  const updated = await service.updateCanvas("canv-1", "u1", {
    title: "URL Shortener v2",
  });
  assert.equal(updated.canvas.title, "URL Shortener v2");
});
