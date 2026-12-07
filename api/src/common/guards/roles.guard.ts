
import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Get the roles required by the endpoint or controller.
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no roles are specified, allow access.
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    // Get the current HTTP request.
    const request = context.switchToHttp().getRequest();

    // The JWT authentication process will attach the user here.
    const user = request.user as { role?: Role } | undefined;

    // Allow access only if the user's role is permitted.
    return Boolean(
      user?.role && requiredRoles.includes(user.role),
    );
  }
}
