import type { Language } from '@/types/notice';

export type Role = 'elderly_user' | 'family_helper' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  language: Language;
  linked_elderly_id: string | null;
}

export interface LoginResponse {
  token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: AuthUser;
}

export interface AuditEntry {
  id: string;
  at: string;
  action: string;
  actor_id: string | null;
  actor_role: Role | 'guest';
  target_type: string | null;
  target_id: string | null;
  meta: Record<string, string | number | boolean> | null;
}

export interface LinkedElderly {
  id: string;
  name: string;
  language: Language;
  recent_activity: { action: string; at: string }[];
}
