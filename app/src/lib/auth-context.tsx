import type { Session, User } from '@supabase/supabase-js';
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
import { ensureProfile } from '@/lib/profile';
import { useSettings } from '@/lib/settings-context';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { SYNTHETIC_EMAIL_DOMAIN, displayAccountIdentifier } from '@/lib/username-auth';
import type { AuthUser } from '@/types/auth';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  /** True until the stored session has been read once, so we never flash the sign-in screen. */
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
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(isSupabaseConfigured);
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
    if (!supabase) return;

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setInitializing(false);
    });

    // One listener for the whole app; screens read this context instead of subscribing again.
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setInitializing(false);
      if (nextSession?.user) {
        const email = nextSession.user.email;
        const syntheticUsername = email?.toLowerCase().endsWith(SYNTHETIC_EMAIL_DOMAIN)
          ? (displayAccountIdentifier(email) ?? undefined)
          : undefined;
        void ensureProfile(languageRef.current, syntheticUsername).catch(() => {
          // The account is valid without a profile row; retried on next launch.
        });
      }
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    // `local` scope: the session is cleared on this phone even when the network is down.
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
    setSession(null);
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
      session,
      user: session?.user ?? null,
      initializing,
      configured: isSupabaseConfigured,
      signOut,
      apiUser,
      apiLoading,
      apiSignIn,
      apiSignOut,
    }),
    [session, initializing, signOut, apiUser, apiLoading, apiSignIn, apiSignOut],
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
