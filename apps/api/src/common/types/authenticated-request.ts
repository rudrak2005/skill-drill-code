import type { Request } from "express";

export type AuthenticatedUser = {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  roles: string[];
  permissions: string[];
};

export type AuthenticatedRequest = Request & {
  requestId?: string;
  sessionId?: string;
  user?: AuthenticatedUser;
};