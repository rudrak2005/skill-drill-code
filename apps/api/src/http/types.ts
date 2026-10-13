export type ApiError = Readonly<{
  code: string;
  details: unknown[];
}>;

export type ApiResponse<T> = Readonly<{
  success: boolean;
  data: T | null;
  message: string;
  error: ApiError | null;
  requestId: string;
}>;

export type HealthData = Readonly<{
  service: "api";
  status: "ok";
  version: string;
  environment: string;
}>;
