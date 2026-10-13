const DEFAULT_API_BASE_URL = "http://localhost:4000/api/v1";

export const webEnv = {
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL,
} as const;
