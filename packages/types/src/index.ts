export type AppEnvironment = "development" | "test" | "staging" | "production";

export type DifficultyClass =
  "Rookie" | "Core" | "Elite" | "Apex" | "Quantum" | "Mindbend";

export type ServiceName = "web" | "api" | "worker";

export type RequestId = string;

export type ServiceHealth = Readonly<{
  service: ServiceName;
  status: "ok";
  version: string;
  environment: AppEnvironment | string;
  requestId?: RequestId;
}>;
