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

import { firebaseAuth, isFirebaseConfigured } from '@/lib/firebase';
import { ensureProfile } from '@/lib/profile';
import { useSettings } from '@/lib/settings-context';
import { SYNTHETIC_EMAIL_DOMAIN, displayAccountIdentifier } from '@/lib/username-auth';

interface AuthContextValue {
  /** Active Firebase Auth user (kept alongside `session` for backward compatibility with screens). */
  session: User | null;
  user: User | null;
  /** True until the persisted auth state has been read once, so we never flash the sign-in screen. */
  initializing: boolean;
  configured: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { language } = useSettings();
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(isFirebaseConfigured);

  // The listener below must not be rebuilt when the language changes, so it reads the latest
  // language through a ref instead of a dependency.
  const languageRef = useRef(language);
  useEffect(() => {
    languageRef.current = language;
  }, [language]);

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

  const value = useMemo<AuthContextValue>(
    () => ({
      session: user,
      user,
      initializing,
      configured: isFirebaseConfigured,
      signOut,
    }),
    [user, initializing, signOut],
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
