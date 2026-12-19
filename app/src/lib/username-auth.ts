import type { TKey } from '@/i18n/translations';
import type { Language } from '@/types/notice';

import { ensureProfile } from './profile';
import { requireSupabase } from './supabase';

export const SYNTHETIC_EMAIL_DOMAIN = '@users.saaradhi.internal';

/**
 * Converts a plain username into an internal synthetic email address required by Supabase Auth.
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
 * Checks if a username is already registered in the profiles table.
 */
export async function isUsernameAvailable(username: string): Promise<boolean> {
  const client = requireSupabase();
  const sanitized = username.trim().toLowerCase();

  const { data, error } = await client
    .from('profiles')
    .select('id')
    .ilike('username', sanitized)
    .maybeSingle();

  if (error) {
    throw error;
  }
  return !data;
}

/**
 * Signs up a new user using a username and password.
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

  const available = await isUsernameAvailable(username);
  if (!available) {
    throw new Error('auth.usernameTaken');
  }

  const client = requireSupabase();
  const email = toSyntheticEmail(username);

  const { data, error } = await client.auth.signUp({
    email,
    password,
  });

  if (error) {
    if (error.message?.includes('already registered') || error.code === 'user_already_exists') {
      throw new Error('auth.usernameTaken');
    }
    throw error;
  }

  // Supabase returns a user with an empty identities array when the email already exists and
  // email confirmation is enabled.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('auth.usernameTaken');
  }

  if (data.user) {
    await ensureProfile(language, username.trim());
  }
}

/**
 * Signs in an existing user using username and password.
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

  const client = requireSupabase();
  const email = toSyntheticEmail(username);

  const { error } = await client.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    if (error.code === 'invalid_credentials' || error.message?.includes('Invalid login')) {
      throw new Error('auth.invalidCredentials');
    }
    throw error;
  }
}
