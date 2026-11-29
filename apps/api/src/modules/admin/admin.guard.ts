import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { hasAnyPrivilegedRole } from "./admin-rbac.utils.js";

export const ADMIN_ROLES_KEY = "admin_required_roles";

@Injectable()
export class AdminRolesGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!req.user?.id) {
      throw new UnauthorizedException("Admin authentication required.");
    }

    const userRoles = req.user.roles ?? [];
    if (!hasAnyPrivilegedRole(userRoles)) {
      throw new ForbiddenException(
        "Access denied: administrative role required.",
      );
    }

    const requiredRoles =
      this.reflector.getAllAndOverride<string[]>(ADMIN_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (requiredRoles.length === 0) {
      return true;
    }

    const allowed = requiredRoles.some((r) => userRoles.includes(r));
    if (!allowed) {
      throw new ForbiddenException(
        "Insufficient administrative privileges for this operation.",
      );
    }

    return true;
  }
}
