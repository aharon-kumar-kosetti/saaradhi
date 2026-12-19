export const ROLES = ['elderly_user', 'family_helper', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Shape kept in api/.data/users.json. The hash never leaves this file. */
export interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  language: 'te' | 'hi' | 'en';
  password_hash: string;
  /** For a family helper: the elderly user they are allowed to help. */
  linked_elderly_id: string | null;
  created_at: string;
}

/** Safe shape for the signed-in user. No password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  language: 'te' | 'hi' | 'en';
  linked_elderly_id: string | null;
}

/** Shape shown in admin lists and helper views: email is masked, no hash. */
export interface ListedUser {
  id: string;
  name: string;
  role: Role;
  language: 'te' | 'hi' | 'en';
  email_masked: string;
  created_at: string;
}

export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  const visible = local.slice(0, 1);
  return `${visible}${'*'.repeat(Math.max(1, Math.min(local.length - 1, 4)))}${domain ? `@${domain}` : ''}`;
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    language: user.language,
    linked_elderly_id: user.linked_elderly_id,
  };
}

export function toListedUser(user: StoredUser): ListedUser {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    language: user.language,
    email_masked: maskEmail(user.email),
    created_at: user.created_at,
  };
}
