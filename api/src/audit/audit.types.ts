import type { Role } from '../auth/auth.types.js';

export const AUDIT_ACTIONS = [
  'auth.login',
  'auth.login_failed',
  'extract.notice',
  'review.created',
  'review.resolved',
  'audit.viewed',
  'helper.viewed',
  'admin.users_viewed',
  'admin.review_viewed',
  'share.created',
  'share.viewed',
  'share.edit_suggested',
  'share.edit_resolved',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditActorRole = Role | 'guest';

export interface AuditActor {
  id: string | null;
  role: AuditActorRole;
}

/**
 * One audit line. It carries who, when and what happened, plus non-sensitive machine codes.
 * Notice text, photos, names, emails and passwords never go in here.
 */
export interface AuditEntry {
  id: string;
  at: string;
  action: AuditAction;
  actor_id: string | null;
  actor_role: AuditActorRole;
  target_type: string | null;
  target_id: string | null;
  meta: Record<string, string | number | boolean> | null;
}

export interface AuditInput {
  action: AuditAction;
  actor?: AuditActor | null;
  targetType?: string | null;
  targetId?: string | null;
  /** Only short codes or counts. Never notice text or personal details. */
  meta?: Record<string, string | number | boolean> | null;
}
