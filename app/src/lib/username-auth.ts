import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';

import type { TKey } from '@/i18n/translations';
import type { Language } from '@/types/notice';

import { requireFirebaseAuth } from './firebase';
import { ensureProfile } from './profile';

export const SYNTHETIC_EMAIL_DOMAIN = '@users.saaradhi.internal';

/**
 * Converts a plain username into an internal synthetic email address for Firebase Email/Password Auth.
 */
export function toSyntheticEmail(username: string): string {
  const sanitized = username.trim().toLowerCase();
  return `${sanitized}${SYNTHETIC_EMAIL_DOMAIN}`;
}

/**
 * Extracts a display username if an email is one of our internal synthetic addresses.
 */
export function displayAccountIdentifier(email?: string | null): string | null {
  if (!email) return null;
  if (email.toLowerCase().endsWith(SYNTHETIC_EMAIL_DOMAIN)) {
    return email.slice(0, -SYNTHETIC_EMAIL_DOMAIN.length);
  }
  return email;
}

/**
 * Validates username format (3-30 characters, alphanumeric and underscores only).
 */
export function validateUsername(username: string): { valid: boolean; errorKey?: TKey } {
  const trimmed = username.trim();
  if (trimmed.length < 3) {
    return { valid: false, errorKey: 'auth.usernameTooShort' };
  }
  if (!/^[a-zA-Z0-9_]{3,30}$/.test(trimmed)) {
    return { valid: false, errorKey: 'auth.usernameInvalidFormat' };
  }
  return { valid: true };
}

/**
 * Validates password format (at least 6 characters).
 */
export function validatePassword(password: string): { valid: boolean; errorKey?: TKey } {
  if (password.length < 6) {
    return { valid: false, errorKey: 'auth.passwordTooShort' };
  }
  return { valid: true };
}

/**
 * Signs up a new user in Firebase Auth using a username and password.
 * Uniqueness is enforced atomically by Firebase Auth on the synthetic email address.
 */
export async function signUpWithUsername(
  username: string,
  password: string,
  language: Language,
): Promise<void> {
  const userValidation = validateUsername(username);
  if (!userValidation.valid) {
    throw new Error(userValidation.errorKey ?? 'auth.usernameInvalidFormat');
  }

  const passValidation = validatePassword(password);
  if (!passValidation.valid) {
    throw new Error(passValidation.errorKey ?? 'auth.passwordTooShort');
  }

  const auth = requireFirebaseAuth();
  const trimmed = username.trim();
  const email = toSyntheticEmail(trimmed);

  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName: trimmed }).catch(() => {
    // Non-fatal: displayAccountIdentifier() can still derive the username from email.
  });
  await ensureProfile(language, trimmed).catch(() => {
    // Non-fatal if Firestore is offline or rules are not yet deployed; retried on next launch.
  });
}

/**
 * Signs in an existing Firebase Auth user using username and password.
 */
export async function signInWithUsername(
  username: string,
  password: string,
): Promise<void> {
  const userValidation = validateUsername(username);
  if (!userValidation.valid) {
    throw new Error(userValidation.errorKey ?? 'auth.usernameInvalidFormat');
  }

  if (!password) {
    throw new Error('auth.passwordRequired');
  }

  const auth = requireFirebaseAuth();
  const email = toSyntheticEmail(username);
  await signInWithEmailAndPassword(auth, email, password);
}
