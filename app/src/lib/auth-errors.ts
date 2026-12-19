import type { AuthError } from '@supabase/supabase-js';

import type { TKey } from '@/i18n/translations';

type AuthErrorLike = Pick<AuthError, 'name' | 'message'> & {
  code?: string;
  status?: number;
};

/** A failed fetch has no HTTP status and no Supabase error code; everything else does. */
function isNetworkFailure(error: AuthErrorLike): boolean {
  return error.name === 'AuthRetryableFetchError' || (error.status === undefined && !error.code);
}

/**
 * `requireSupabase()` throws this when the build has no URL/anon key. That is a setup problem, not
 * a connectivity one, and telling the user to check their internet would send them the wrong way.
 */
export const NOT_CONFIGURED = 'supabase_not_configured';

export function isNotConfiguredError(error: unknown): boolean {
  return error instanceof Error && error.message === NOT_CONFIGURED;
}

const RATE_LIMIT_CODES = ['over_request_rate_limit', 'over_sms_send_rate_limit', 'over_email_send_rate_limit'];
const EXPIRED_CODES = ['otp_expired', 'token_has_expired', 'session_expired'];

/**
 * Maps a Supabase Auth or app auth error onto one of our translation keys.
 */
export function authErrorKey(
  error: AuthErrorLike | Error | unknown,
  stage: 'send' | 'verify' | 'google' | 'username_signin' | 'username_signup',
): TKey {
  if (error instanceof Error && error.message.startsWith('auth.')) {
    return error.message as TKey;
  }

  const err = error as AuthErrorLike;
  const code = err?.code ?? '';

  if (isNetworkFailure(err)) return 'error.network';
  if (RATE_LIMIT_CODES.includes(code) || err?.status === 429) return 'otp.rateLimited';
  if (stage === 'verify' && EXPIRED_CODES.includes(code)) return 'otp.expired';

  if (stage === 'username_signin' || stage === 'username_signup') {
    if (code === 'invalid_credentials' || err?.message?.includes('Invalid login')) {
      return 'auth.invalidCredentials';
    }
    if (code === 'user_already_exists' || err?.message?.includes('already registered')) {
      return 'auth.usernameTaken';
    }
  }

  // The project has no SMS provider configured, so nothing can be sent.
  if (code === 'phone_provider_disabled' || code === 'sms_provider_disabled') return 'auth.smsOff';
  if (stage === 'send' && (code === 'validation_failed' || err?.status === 400)) return 'phone.invalid';
  if (code === 'phone_not_confirmed' || code === 'phone_exists') return 'otp.invalid';
  if (stage === 'google') return 'auth.googleFailed';
  return stage === 'verify' ? 'otp.invalid' : 'error.generic';
}
