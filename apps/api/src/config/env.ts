export type ApiConfig = Readonly<{
  host: string;
  port: number;
  nodeEnv: string;
  version: string;
}>;

function parsePort(value: string | undefined, fallback: number) {
  const port = Number(value ?? fallback);

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid API_PORT: ${value ?? "undefined"}`);
  }

  return port;
}

export function loadConfig(): ApiConfig {
  return {
    host: process.env.API_HOST || "0.0.0.0",
    port: parsePort(process.env.API_PORT, 4000),
    nodeEnv: process.env.NODE_ENV || "development",
    version: process.env.npm_package_version || "0.1.0",
  };
}
