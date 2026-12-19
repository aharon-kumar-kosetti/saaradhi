import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { Platform, TurboModuleRegistry } from 'react-native';

import { requireFirebaseAuth } from './firebase';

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
 * Opens the native Google account picker and exchanges the resulting Google ID token for a
 * Firebase Auth session. The client secret stays on Firebase; the app only holds the public
 * Web client ID.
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
    // Ensure Firebase is configured before launching the Google account picker.
    requireFirebaseAuth();
    if (!google || !webClientId) {
      return { ok: false, reason: 'unavailable' };
    }
    return await signInWithNative(google);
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
