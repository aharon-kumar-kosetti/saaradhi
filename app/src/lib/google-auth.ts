import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

import { requireFirebaseAuth } from './firebase';

export type GoogleSignInResult =
  | { ok: true }
  | { ok: false; reason: 'cancelled' | 'unavailable' | 'not_configured' | 'failed' };

type GoogleModule = typeof import('@react-native-google-signin/google-signin');

let cached: GoogleModule | null | undefined;
let pendingState: string | null = null;

/**
 * The native module only exists in a development/production build. The package calls
 * `getEnforcing('RNGoogleSignin')` as soon as it is imported, and Metro surfaces that rejection as
 * an uncaught error even when the import is caught, so ask the registry first and never touch the
 * package on a binary that lacks it — Expo Go, or the web build.
 */
function hasNativeModule(): boolean {
  try {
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
const callbackUrlOverride = (process.env.EXPO_PUBLIC_GOOGLE_CALLBACK_URL ?? '').trim();
const DEFAULT_CALLBACK_URL = 'https://saaradhi-return.web.app/cb.html';

/** Reads one OAuth parameter from either query string or hash fragment. */
function readParam(url: string, name: string): string | null {
  const match = new RegExp(`[?#&]${name}=([^&#]+)`).exec(url);
  return match ? decodeURIComponent(match[1]) : null;
}

function randomToken(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Builds an `exp://<metro-host>/--/auth/callback` return URL for Expo Go so Android routes the
 * callback back into Expo Go (never into any installed `saaradhi://` APK).
 */
function getRedirectTo(): string {
  const linkingUri = Constants.linkingUri;
  if (typeof linkingUri === 'string' && /^exps?:\/\//i.test(linkingUri)) {
    const base = linkingUri.replace(/\/+$/, '');
    return base.endsWith('/--') ? `${base}/auth/callback` : `${base}/--/auth/callback`;
  }

  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  if (typeof hostUri === 'string' && hostUri.length > 0) {
    return `exp://${hostUri}/--/auth/callback`;
  }

  const scriptURL = (NativeModules as { SourceCode?: { scriptURL?: string } })?.SourceCode?.scriptURL;
  const hostMatch = typeof scriptURL === 'string' ? /^https?:\/\/([^/]+)/.exec(scriptURL) : null;
  if (hostMatch?.[1]) {
    return `exp://${hostMatch[1]}/--/auth/callback`;
  }

  return Linking.createURL('auth/callback');
}

/**
 * Exchanges the Google OIDC `id_token` returned to Expo Go (via `openAuthSessionAsync` or
 * `/auth/callback`) for a real Firebase Auth session.
 */
export async function completeBrowserSignIn(
  url: string,
  expectedState?: string | null,
): Promise<GoogleSignInResult> {
  const errorParam = readParam(url, 'error');
  if (errorParam) {
    if (__DEV__) {
      console.warn('[google-auth] oauth error:', errorParam, readParam(url, 'error_description'));
    }
    return {
      ok: false,
      reason: errorParam === 'access_denied' || errorParam === 'cancelled' ? 'cancelled' : 'failed',
    };
  }

  const stateToCheck = expectedState ?? pendingState;
  const returnedState = readParam(url, 'state');
  if (stateToCheck && returnedState && stateToCheck !== returnedState) {
    return { ok: false, reason: 'failed' };
  }

  const idToken = readParam(url, 'id_token');
  if (!idToken) return { ok: false, reason: 'failed' };

  try {
    const auth = requireFirebaseAuth();
    const credential = GoogleAuthProvider.credential(idToken);
    await signInWithCredential(auth, credential);
    pendingState = null;
    return { ok: true };
  } catch (error) {
    if (__DEV__) console.warn('[google-auth] Firebase credential exchange failed:', error);
    return { ok: false, reason: 'failed' };
  }
}

/**
 * Direct Google OIDC `id_token` flow for Expo Go: opens `accounts.google.com` directly, receives
 * the signed Google ID token at `https://<projectId>.web.app/cb.html`, bounces back into Expo Go
 * via `exp://<hostUri>/--/auth/callback`, and signs into Firebase Auth with `signInWithCredential`.
 */
async function signInWithBrowser(): Promise<GoogleSignInResult> {
  if (!webClientId) return { ok: false, reason: 'not_configured' };

  const auth = requireFirebaseAuth();
  const appRedirect = getRedirectTo();
  const callbackUri = callbackUrlOverride || DEFAULT_CALLBACK_URL;
  const stateToken = randomToken();
  const nonce = randomToken();
  pendingState = stateToken;

  const packedState = `${appRedirect}|${stateToken}`;
  const googleAuthUrl =
    'https://accounts.google.com/o/oauth2/v2/auth' +
    `?client_id=${encodeURIComponent(webClientId)}` +
    `&redirect_uri=${encodeURIComponent(callbackUri)}` +
    '&response_type=id_token' +
    `&scope=${encodeURIComponent('openid email profile')}` +
    `&nonce=${encodeURIComponent(nonce)}` +
    `&state=${encodeURIComponent(packedState)}` +
    '&prompt=select_account';

  if (__DEV__) console.warn('[google-auth] appRedirect:', appRedirect, 'callbackUri:', callbackUri);

  const beforeUid = auth.currentUser?.uid ?? null;
  const result = await WebBrowser.openAuthSessionAsync(googleAuthUrl, appRedirect);
  if (__DEV__) console.warn('[google-auth] browser result:', result.type);

  if (result.type !== 'success') {
    if (auth.currentUser && auth.currentUser.uid !== beforeUid) return { ok: true };
    return { ok: false, reason: 'cancelled' };
  }

  return completeBrowserSignIn(result.url, stateToken);
}

/**
 * Opens the native Google account picker and exchanges the resulting Google ID token for a
 * Firebase Auth session (used automatically in development/production Android & iOS builds).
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

  const idToken = response.data.idToken;
  if (!idToken) return { ok: false, reason: 'failed' };

  const auth = requireFirebaseAuth();
  const credential = GoogleAuthProvider.credential(idToken);
  await signInWithCredential(auth, credential);
  return { ok: true };
}

export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  if (Platform.OS === 'web') return { ok: false, reason: 'unavailable' };

  const google = await loadGoogleModule();

  try {
    requireFirebaseAuth();
    if (google && webClientId) {
      return await signInWithNative(google);
    }
    return await signInWithBrowser();
  } catch (error) {
    if (google && google.isErrorWithCode(error)) {
      if (error.code === google.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return { ok: false, reason: 'unavailable' };
      }
      if (error.code === google.statusCodes.IN_PROGRESS) {
        return { ok: false, reason: 'cancelled' };
      }
    }
    if (error instanceof Error && error.message === 'firebase_not_configured') {
      return { ok: false, reason: 'not_configured' };
    }
    if (__DEV__) console.warn('[google-auth] Firebase Google sign-in failed:', error);
    return { ok: false, reason: 'failed' };
  }
}
