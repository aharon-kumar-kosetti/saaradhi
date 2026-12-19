import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { AuditService } from '../audit/audit.service.js';
import { burnPasswordCheck, verifyPassword } from './password.js';
import { signToken, verifyToken } from './token.js';
import { toPublicUser, type PublicUser, type StoredUser } from './auth.types.js';
import { UserStore } from './users.store.js';

const EMAIL_MAX = 254;
const PASSWORD_MAX = 200;
const DEFAULT_TTL_SECONDS = 12 * 60 * 60;

export interface LoginResult {
  token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: PublicUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserStore,
    private readonly audit: AuditService,
  ) {}

  private secret(): string {
    return (process.env.JWT_SECRET ?? '').trim();
  }

  ttlSeconds(): number {
    const value = Number.parseInt(process.env.AUTH_TOKEN_TTL_HOURS ?? '', 10);
    return Number.isInteger(value) && value > 0 && value <= 24 * 30 ? value * 3600 : DEFAULT_TTL_SECONDS;
  }

  async login(body: unknown): Promise<LoginResult> {
    const { email, password } = parseLogin(body);

    const secret = this.secret();
    if (!secret || secret.length < 16) {
      throw new ServiceUnavailableException({
        code: 'auth_not_configured',
        message: 'Login is not switched on yet. Set JWT_SECRET in the API .env.',
      });
    }

    const user = this.users.findByEmail(email);
    const ok = user ? await verifyPassword(password, user.password_hash) : false;
    if (!user) await burnPasswordCheck(password);

    if (!user || !ok) {
      // Never store the attempted email: it may belong to a real person.
      this.audit.record({ action: 'auth.login_failed', targetType: 'user' });
      throw new UnauthorizedException({ code: 'invalid_credentials', message: 'Email or password is wrong.' });
    }

    const ttl = this.ttlSeconds();
    const token = signToken({ sub: user.id, role: user.role }, secret, ttl);
    this.audit.record({
      action: 'auth.login',
      actor: { id: user.id, role: user.role },
      targetType: 'user',
      targetId: user.id,
    });

    return { token, token_type: 'Bearer', expires_in: ttl, user: toPublicUser(user) };
  }

  /** Resolves a bearer token to the current stored user. Role changes apply at once. */
  userFromToken(token: string): StoredUser | null {
    const secret = this.secret();
    if (!secret || secret.length < 16) return null;
    const payload = verifyToken(token, secret);
    if (!payload) return null;
    const user = this.users.findById(payload.sub);
    if (!user) return null;
    return user;
  }
}

function parseLogin(body: unknown): { email: string; password: string } {
  if (!body || typeof body !== 'object') {
    throw new BadRequestException({ code: 'invalid_body', message: 'Expected { email, password }.' });
  }
  const { email, password } = body as { email?: unknown; password?: unknown };
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new BadRequestException({ code: 'invalid_body', message: 'email and password must be strings.' });
  }
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail.length === 0 || cleanEmail.length > EMAIL_MAX || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new BadRequestException({ code: 'invalid_body', message: 'email is not valid.' });
  }
  if (password.length === 0 || password.length > PASSWORD_MAX) {
    throw new BadRequestException({ code: 'invalid_body', message: 'password is required.' });
  }
  return { email: cleanEmail, password };
}
