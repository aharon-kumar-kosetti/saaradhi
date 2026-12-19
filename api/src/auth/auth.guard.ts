import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { isRole, type Role, type StoredUser } from './auth.types.js';
import { AuthService } from './auth.service.js';

export const ROLES_KEY = 'saaradhi_roles';

/** Allow-list the roles that may call this handler. Without it, any signed-in role may call. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export interface AuthedRequest extends Request {
  user?: StoredUser;
}

function bearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || null;
}

/** 401 when there is no valid session. Use on endpoints that need any signed-in user. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = bearerToken(req);
    const user = token ? this.auth.userFromToken(token) : null;
    if (!user) {
      throw new UnauthorizedException({ code: 'unauthorized', message: 'Sign in to continue.' });
    }
    req.user = user;
    return this.checkRoles(context, req, user);
  }

  private checkRoles(context: ExecutionContext, req: AuthedRequest, user: StoredUser): boolean {
    const allowed = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!allowed || allowed.length === 0) return true;
    if (!allowed.includes(user.role)) {
      throw new ForbiddenException({
        code: 'forbidden',
        message: `This action is not allowed for the ${user.role} role.`,
      });
    }
    return true;
  }
}

/**
 * For public endpoints that still want to credit a signed-in user in the audit log.
 * A missing or bad token is treated as guest, never as an error.
 */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = bearerToken(req);
    const user = token ? this.auth.userFromToken(token) : null;
    if (user) req.user = user;
    return true;
  }
}

/** Reads the user attached by AuthGuard. Only valid on guarded routes. */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): StoredUser => {
  const req = context.switchToHttp().getRequest<AuthedRequest>();
  return req.user as StoredUser;
});

export function actorOf(req: AuthedRequest): { id: string | null; role: Role | 'guest' } {
  if (req.user && isRole(req.user.role)) return { id: req.user.id, role: req.user.role };
  return { id: null, role: 'guest' };
}
