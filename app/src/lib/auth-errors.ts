import type { TKey } from '@/i18n/translations';

type FirebaseErrorLike = {
  code?: string;
  message?: string;
  name?: string;
};

/**
 * `requireFirebaseAuth()` throws this when the build has no Firebase config in `.env`.
 */
export const NOT_CONFIGURED = 'firebase_not_configured';

export function isNotConfiguredError(error: unknown): boolean {
  return error instanceof Error && error.message === NOT_CONFIGURED;
}

const NETWORK_CODES = ['auth/network-request-failed'];
const RATE_LIMIT_CODES = ['auth/too-many-requests', 'auth/quota-exceeded'];
const EXPIRED_CODES = ['auth/code-expired', 'auth/session-expired'];
const INVALID_CREDENTIAL_CODES = [
  'auth/invalid-credential',
  'auth/wrong-password',
  'auth/user-not-found',
  'auth/invalid-login-credentials',
];

/**
 * Maps a Firebase Auth or app auth error onto one of our translation keys.
 */
export function authErrorKey(
  error: FirebaseErrorLike | Error | unknown,
  stage: 'send' | 'verify' | 'google' | 'username_signin' | 'username_signup',
): TKey {
  if (error instanceof Error && error.message.startsWith('auth.')) {
    return error.message as TKey;
  }
  if (isNotConfiguredError(error)) {
    return 'auth.notConfigured';
  }

  const err = error as FirebaseErrorLike;
  const code = err?.code ?? '';

  if (NETWORK_CODES.includes(code)) return 'error.network';
  if (RATE_LIMIT_CODES.includes(code)) return 'otp.rateLimited';
  if (stage === 'verify' && EXPIRED_CODES.includes(code)) return 'otp.expired';

  if (stage === 'username_signin' || stage === 'username_signup') {
    if (INVALID_CREDENTIAL_CODES.includes(code)) {
      return 'auth.invalidCredentials';
    }
    if (code === 'auth/email-already-in-use') {
      return 'auth.usernameTaken';
    }
    if (code === 'auth/weak-password') {
      return 'auth.passwordTooShort';
    }
    if (code === 'auth/invalid-email') {
      return 'auth.usernameInvalidFormat';
    }
  }

  if (code === 'auth/operation-not-allowed' || code === 'auth/missing-phone-number') {
    return 'auth.smsOff';
  }
  if (stage === 'send' && code === 'auth/invalid-phone-number') return 'phone.invalid';
  if (code === 'auth/invalid-verification-code' || code === 'auth/invalid-verification-id') {
    return 'otp.invalid';
  }
  if (stage === 'google') return 'auth.googleFailed';
  return stage === 'verify' ? 'otp.invalid' : 'error.generic';
}
