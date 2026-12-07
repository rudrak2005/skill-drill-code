export type AuthUser = {
  id: string;
  email: string;
  displayName: string;
  username?: string | null;
  emailVerified: boolean;
  roles: string[];
  permissions: string[];
};

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
    details?: string[];
  };
  message?: string;
  requestId?: string;
};

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4000/api/v1"
    : "https://skill-drill-code.onrender.com/api/v1");

const AUTH_CACHE_TTL_MS = 15_000;
let currentUserCache: { ts: number; user: AuthUser } | null = null;
let currentUserInFlight: Promise<AuthUser> | null = null;

export function clearCurrentUserCache(): void {
  currentUserCache = null;
}

export async function authRequest<T>(
  path: string,
  options: {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
} = {},
): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error("The API base URL is not configured.");
  }

  if ((options.method ?? "POST") !== "GET") {
    currentUserCache = null;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "POST",
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(options.body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
    },
    ...(options.body !== undefined
      ? { body: JSON.stringify(options.body) }
      : {}),
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiResponse<T>
    | null;

  if (!response.ok || payload?.success === false || !payload) {
    const message =
      payload &&
      typeof payload.error?.message === "string"
        ? payload.error.message
        : "The request could not be completed. Please try again.";

    throw new Error(message);
  }

  // The API interceptor wraps responses under `data`.
  if (payload.data !== undefined) {
    return payload.data;
  }

  return payload as T;
}

export async function getCurrentUser(): Promise<AuthUser> {
  if (currentUserCache && Date.now() - currentUserCache.ts < AUTH_CACHE_TTL_MS) {
    return currentUserCache.user;
  }
  if (currentUserInFlight) {
    return currentUserInFlight;
  }

  currentUserInFlight = authRequest<{ user: AuthUser }>("/auth/me", {
    method: "GET",
  })
    .then((result) => {
      currentUserCache = { ts: Date.now(), user: result.user };
      return result.user;
    })
    .finally(() => {
      currentUserInFlight = null;
    });

  return currentUserInFlight;
}

export async function signOut(): Promise<void> {
  await authRequest<{ message: string }>("/auth/logout");
}