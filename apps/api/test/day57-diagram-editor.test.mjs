import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DIAGRAM_EDITOR_VERSION,
  DEFAULT_CANVAS_EDGES,
  DEFAULT_CANVAS_NODES,
} from "../dist/modules/system-design/system-design.utils.js";
import { SystemDesignService } from "../dist/modules/system-design/system-design.service.js";

test("Day 57 Diagram Editor is versioned", () => {
  assert.equal(DIAGRAM_EDITOR_VERSION, "day57-diagram-editor-v1");
});

test("SystemDesignService saveVersion and restoreVersion manage diagram checkpoints", async () => {
  const service = new SystemDesignService();
  let currentVersion = 1;
  let storedCanvas = {
    id: "canv-1",
    userId: "u1",
    currentVersion,
    nodesJson: DEFAULT_CANVAS_NODES,
    edgesJson: DEFAULT_CANVAS_EDGES,
    groupsJson: [{ id: "g1", title: "Edge", x: 10, y: 10, width: 200, height: 150 }],
    notesText: "Initial notes",
  };
  let storedVersions = [];

  service.prisma = {
    systemDesignCanvas: {
      async findFirst() {
        return storedCanvas;
      },
      async update({ data }) {
        storedCanvas = { ...storedCanvas, ...data };
        return storedCanvas;
      },
    },
    systemDesignCanvasVersion: {
      async create({ data }) {
        const rec = { id: `ver-${storedVersions.length + 1}`, ...data };
        storedVersions.push(rec);
        return rec;
      },
      async findFirst({ where }) {
        return storedVersions.find((v) => v.id === where.id) || null;
      },
    },
    async $transaction(ops) {
      return Promise.all(ops);
    },
  };

  const savedVer = await service.saveVersion("canv-1", "u1", "v2 — Added Cache");
  assert.equal(savedVer.savedVersion.versionNumber, 2);
  assert.equal(savedVer.savedVersion.label, "v2 — Added Cache");

  // Mutate active canvas
  storedCanvas.notesText = "Modified notes";
  const restored = await service.restoreVersion("canv-1", savedVer.savedVersion.id, "u1");
  assert.equal(restored.restoredFromVersion, 2);
  assert.equal(restored.canvas.notesText, "Initial notes");
});
