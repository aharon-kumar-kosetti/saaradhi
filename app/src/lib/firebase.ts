import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: (process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '').trim(),
  authDomain: (process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '').trim(),
  projectId: (process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '').trim(),
  storageBucket: (process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '').trim(),
  messagingSenderId: (process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '').trim(),
  appId: (process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '').trim(),
};

/** All values are public client identifiers (data access is guarded by Firestore Security Rules). */
export const isFirebaseConfigured =
  firebaseConfig.apiKey.length > 0 &&
  firebaseConfig.projectId.length > 0 &&
  firebaseConfig.appId.length > 0;

const isServerRender = typeof window === 'undefined';

type ReactNativePersistenceFn = (storage: typeof AsyncStorage) => Persistence;

const getReactNativePersistence = (
  FirebaseAuth as unknown as { getReactNativePersistence?: ReactNativePersistenceFn }
).getReactNativePersistence;

function createFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

function createFirebaseAuth(app: FirebaseApp | null): Auth | null {
  if (!app) return null;
  // On React Native (Android/iOS), Metro resolves firebase/auth to its RN entry which exports
  // getReactNativePersistence so auth sessions persist across app restarts via AsyncStorage.
  if (!isServerRender && Platform.OS !== 'web' && getReactNativePersistence) {
    try {
      return initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });
    } catch {
      // Fast Refresh / second evaluation: Auth is already initialized on this FirebaseApp.
      return getAuth(app);
    }
  }
  return getAuth(app);
}

export const firebaseApp: FirebaseApp | null = createFirebaseApp();
export const firebaseAuth: Auth | null = createFirebaseAuth(firebaseApp);
export const firestoreDb: Firestore | null = firebaseApp ? getFirestore(firebaseApp) : null;

export function requireFirebaseAuth(): Auth {
  if (!firebaseAuth) throw new Error('firebase_not_configured');
  return firebaseAuth;
}

export function requireFirestore(): Firestore {
  if (!firestoreDb) throw new Error('firebase_not_configured');
  return firestoreDb;
}
