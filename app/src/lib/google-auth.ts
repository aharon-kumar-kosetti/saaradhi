import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform, TurboModuleRegistry } from 'react-native';

import { requireSupabase } from './supabase';

export type GoogleSignInResult =
  | { ok: true }
  | { ok: false; reason: 'cancelled' | 'unavailable' | 'not_configured' | 'failed' };

type GoogleModule = typeof import('@react-native-google-signin/google-signin');

let cached: GoogleModule | null | undefined;

/**
 * The native module only exists in a development/production build. The package calls
 * `getEnforcing('RNGoogleSignin')` as soon as it is imported, and Metro surfaces that rejection as
 * an uncaught error even when the import is caught, so ask the registry first and never touch the
 * package on a binary that lacks it — Expo Go, or the web build.
 */
function hasNativeModule(): boolean {
  try {
    // `get` answers null where the package's `getEnforcing` throws.
    return TurboModuleRegistry.get('RNGoogleSignin') != null;
  } catch {
    return false;
  }
}

async function loadGoogleModule(): Promise<GoogleModule | null> {
  if (cached !== undefined) return cached;
  if (!hasNativeModule()) {
    cached = null;
    return cached;
  }
  try {
    cached = await import('@react-native-google-signin/google-signin');
  } catch {
    cached = null;
  }
  return cached;
}

const webClientId = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '').trim();
const iosClientId = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '').trim();

/**
 * Where Supabase sends the browser back to. This must be allow-listed in
 * Authentication → URL Configuration, and has to match what the running build can open:
 * `exp://<lan-ip>:8081/--/auth/callback` in Expo Go, `saaradhi://auth/callback` in a dev build.
 * Built lazily because expo-linking reads the runtime host, which does not exist during web SSR.
 */
function getRedirectTo(): string {
  return Linking.createURL('auth/callback');
}

/** Reads one OAuth parameter without URL, which React Native implements only partially. */
function readParam(url: string, name: string): string | null {
  const match = new RegExp(`[?#&]${name}=([^&#]+)`).exec(url);
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Supabase-hosted Google consent in the system browser. This is the path Expo Go can take: it
 * needs only the Google provider configured in the Supabase dashboard, so the app ships no client
 * ID for it and no client secret exists anywhere in the app.
 */
async function signInWithBrowser(): Promise<GoogleSignInResult> {
  // On the web build the session would have to be read out of the URL, which this client is
  // configured not to do; the app targets Android.
  if (Platform.OS === 'web') return { ok: false, reason: 'unavailable' };

  const client = requireSupabase();
  const redirectTo = getRedirectTo();
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) {
    if (__DEV__) console.warn('[google-auth] authorize failed:', error?.message, error?.status);
    return { ok: false, reason: 'failed' };
  }
  if (__DEV__) console.warn('[google-auth] redirectTo:', redirectTo);

  const before = (await client.auth.getSession()).data.session?.user.id ?? null;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  // A rejected redirect shows up here as `dismiss` (the sheet closes without our scheme), which is
  // not the user cancelling; logging the type is the only way to tell the two apart on a device.
  if (__DEV__) console.warn('[google-auth] browser result:', result.type);
  if (result.type !== 'success') {
    // Android can hand the deep link to the app and close the tab, so `/auth/callback` finishes the
    // exchange while this call reports `dismiss`. A session that was not there before is success.
    const session = (await client.auth.getSession()).data.session;
    if (session && session.user.id !== before) return { ok: true };
    return { ok: false, reason: 'cancelled' };
  }
  return completeBrowserSignIn(result.url);
}

/**
 * Turns the URL Supabase redirected to into a session. Two callers: the button flow above, which
 * gets the URL from the in-app browser, and `/auth/callback`, which gets it as a deep link when
 * Android restarted the app while the consent page was open.
 */
export async function completeBrowserSignIn(url: string): Promise<GoogleSignInResult> {
  // Closing the consent screen comes back as an explicit error parameter; a refusal to share the
  // account is a cancellation, not a broken setup.
  const refused = readParam(url, 'error');
  if (refused) {
    if (__DEV__) {
      console.warn('[google-auth] oauth error:', refused, readParam(url, 'error_description'));
    }
    return { ok: false, reason: refused === 'access_denied' ? 'cancelled' : 'failed' };
  }

  const code = readParam(url, 'code');
  if (!code) return { ok: false, reason: 'failed' };

  try {
    const { error } = await requireSupabase().auth.exchangeCodeForSession(code);
    if (__DEV__ && error) {
      console.warn('[google-auth] exchange failed:', error.message, error.status);
    }
    return error ? { ok: false, reason: 'failed' } : { ok: true };
  } catch {
    // Supabase keys missing, or no PKCE verifier left in storage for this code.
    return { ok: false, reason: 'failed' };
  }
}

/**
 * Opens the native Google account picker and exchanges the resulting ID token for a Supabase
 * session. The ID token is verified by Supabase against the client IDs configured there; the app
 * never holds a client secret.
 */
async function signInWithNative(google: GoogleModule): Promise<GoogleSignInResult> {
  google.GoogleSignin.configure({
    webClientId,
    iosClientId: iosClientId || undefined,
    offlineAccess: false,
  });
  await google.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

  const response = await google.GoogleSignin.signIn();
  if (google.isCancelledResponse(response)) return { ok: false, reason: 'cancelled' };
  if (!google.isSuccessResponse(response)) return { ok: false, reason: 'failed' };

  const token = response.data.idToken;
  if (!token) return { ok: false, reason: 'failed' };

  const { error } = await requireSupabase().auth.signInWithIdToken({ provider: 'google', token });
  if (error) return { ok: false, reason: 'failed' };
  return { ok: true };
}

export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  // The web build cannot finish this flow (session detection is off) and react-native-web has no
  // native module to find; answer before either is touched.
  if (Platform.OS === 'web') return { ok: false, reason: 'unavailable' };

  const google = await loadGoogleModule();

  try {
    // The native picker is one tap shorter, so use it whenever this build has it and the client
    // ID that makes its ID token valid for our Supabase project.
    if (google && webClientId) return await signInWithNative(google);
    return await signInWithBrowser();
  } catch (error) {
    if (google && google.isErrorWithCode(error)) {
      if (error.code === google.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return { ok: false, reason: 'unavailable' };
      }
      // IN_PROGRESS means a second tap while the picker is open: not a failure to report.
      if (error.code === google.statusCodes.IN_PROGRESS) return { ok: false, reason: 'cancelled' };
    }
    if (error instanceof Error && error.message === 'supabase_not_configured') {
      return { ok: false, reason: 'not_configured' };
    }
    return { ok: false, reason: 'failed' };
  }
}
