import { onAuthStateChanged, signOut as firebaseSignOut, type User } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { loadSession, signIn as apiSignInRequest, signOut as apiSignOutRequest } from '@/lib/auth';
import { firebaseAuth, isFirebaseConfigured } from '@/lib/firebase';
import { ensureProfile } from '@/lib/profile';
import { useSettings } from '@/lib/settings-context';
import { SYNTHETIC_EMAIL_DOMAIN, displayAccountIdentifier } from '@/lib/username-auth';
import type { AuthUser } from '@/types/auth';

interface AuthContextValue {
  /** Active Firebase Auth user (kept alongside `session` for backward compatibility with screens). */
  session: User | null;
  user: User | null;
  /** True until the persisted auth state has been read once, so we never flash the sign-in screen. */
  initializing: boolean;
  configured: boolean;
  signOut: () => Promise<void>;
  /** Role-based backend API account (elderly_user / family_helper / admin). */
  apiUser: AuthUser | null;
  apiLoading: boolean;
  apiSignIn: (email: string, password: string) => Promise<void>;
  apiSignOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { language } = useSettings();
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(isFirebaseConfigured);
  const [apiUser, setApiUser] = useState<AuthUser | null>(null);
  const [apiLoading, setApiLoading] = useState(true);

  // The listener below must not be rebuilt when the language changes, so it reads the latest
  // language through a ref instead of a dependency.
  const languageRef = useRef(language);
  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    let active = true;
    loadSession().then((stored) => {
      if (!active) return;
      setApiUser(stored?.user ?? null);
      setApiLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!firebaseAuth) return;

    const unsubscribe = onAuthStateChanged(firebaseAuth, (nextUser) => {
      setUser(nextUser);
      setInitializing(false);
      if (nextUser) {
        const email = nextUser.email;
        const syntheticUsername = email?.toLowerCase().endsWith(SYNTHETIC_EMAIL_DOMAIN)
          ? (displayAccountIdentifier(email) ?? undefined)
          : undefined;
        void ensureProfile(languageRef.current, syntheticUsername).catch(() => {
          // The account is valid even if Firestore rules/network fail; retried on next launch.
        });
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    if (!firebaseAuth) return;
    await firebaseSignOut(firebaseAuth);
    setUser(null);
  }, []);

  const apiSignIn = useCallback(async (email: string, password: string) => {
    const signedIn = await apiSignInRequest(email, password);
    setApiUser(signedIn);
  }, []);

  const apiSignOut = useCallback(async () => {
    await apiSignOutRequest();
    setApiUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session: user,
      user,
      initializing,
      configured: isFirebaseConfigured,
      signOut,
      apiUser,
      apiLoading,
      apiSignIn,
      apiSignOut,
    }),
    [user, initializing, signOut, apiUser, apiLoading, apiSignIn, apiSignOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

/** Where a returning user belongs: guests and signed-in users go straight in, everyone else signs in. */
export function useEntryRoute(): '/home' | '/sign-in' {
  const { session } = useAuth();
  const { settings } = useSettings();
  return session || settings.guestMode ? '/home' : '/sign-in';
}
