import { createServer } from "node:http";
import { createApp } from "./app.js";
import { loadConfig } from "./config/env.js";

const config = loadConfig();
const server = createServer(createApp(config));

function shutdown(signal: string) {
  console.log(`[api] ${signal} received; shutting down`);
  server.close(() => {
    console.log("[api] server closed");
    process.exit(0);
  });
}

server.on("error", (error) => {
  console.error("[api] server error", error);
  process.exitCode = 1;
});

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

server.listen(config.port, config.host, () => {
  console.log(
    `[api] SkillDrillCode API listening on http://${config.host}:${config.port}`,
  );
  console.log(`[api] health: /api/v1/health`);
});
