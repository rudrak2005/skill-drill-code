export type WorkerState = "stopped" | "running";

export type WorkerInfo = Readonly<{
  name: string;
  state: WorkerState;
  version: string;
}>;

export function createWorker(
  name = process.env.WORKER_NAME || "algoarena-worker",
) {
  let state: WorkerState = "stopped";
  let heartbeat: NodeJS.Timeout | undefined;

  const info = (): WorkerInfo => ({
    name,
    state,
    version: process.env.npm_package_version || "0.1.0",
  });

  return {
    start() {
      if (state === "running") {
        return info();
      }

      state = "running";
      heartbeat = setInterval(() => {
        console.log(`[worker] heartbeat ${name}`);
      }, 30_000);
      heartbeat.unref();
      console.log(`[worker] ${name} started`);
      return info();
    },
    stop() {
      if (heartbeat) {
        clearInterval(heartbeat);
        heartbeat = undefined;
      }

      state = "stopped";
      console.log(`[worker] ${name} stopped`);
      return info();
    },
    info,
  };
}

if (require.main === module) {
  const worker = createWorker();
  worker.start();

  const shutdown = (signal: string) => {
    console.log(`[worker] ${signal} received; shutting down`);
    worker.stop();
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}
