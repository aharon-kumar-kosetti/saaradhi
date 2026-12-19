import jwt from 'jsonwebtoken';

export interface TokenPayload {
  sub: string;
  role: string;
}

export function signToken(payload: TokenPayload, secret: string, ttlSeconds: number): string {
  return jwt.sign(payload, secret, { expiresIn: ttlSeconds, algorithm: 'HS256' });
}

/** Returns null for bad, expired or wrongly signed tokens instead of throwing. */
export function verifyToken(token: string, secret: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (!decoded || typeof decoded !== 'object') return null;
    const { sub, role } = decoded as Partial<TokenPayload>;
    if (typeof sub !== 'string' || typeof role !== 'string') return null;
    return { sub, role };
  } catch {
    return null;
  }
}
