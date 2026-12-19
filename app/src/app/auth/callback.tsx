import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/tokens';
import { useAuth } from '@/lib/auth-context';
import { completeBrowserSignIn } from '@/lib/google-auth';
import { useSettings } from '@/lib/settings-context';

/**
 * Where Supabase's browser redirect lands when the app was not alive to read it: Android can kill a
 * backgrounded app while the consent page is open, and the deep link is then the only signal we
 * get. Exchanging the code here is what makes sign-in survive that restart instead of dead-ending
 * on an unmatched route. The normal path never reaches this screen — the in-app browser hands the
 * URL straight back to the sign-in button.
 */
export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ code?: string; error?: string }>();
  const { session } = useAuth();
  const { setGuestMode } = useSettings();
  const handled = useRef(false);

  useEffect(() => {
    // A re-render or a second deep link must not spend the single-use code twice.
    if (handled.current) return;
    handled.current = true;

    const finish = async () => {
      // Already signed in: the button flow won the race, so there is nothing left to exchange.
      if (session) {
        router.replace('/home');
        return;
      }

      const query = Object.entries(params)
        .filter(([, value]) => typeof value === 'string' && value.length > 0)
        .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
        .join('&');
      const result = await completeBrowserSignIn(`saaradhi://auth/callback?${query}`);

      if (result.ok) {
        await setGuestMode(false);
        router.replace('/home');
        return;
      }
      // A refusal in the account chooser is a normal answer; only a real failure gets a message.
      if (result.reason === 'cancelled') router.replace('/sign-in');
      else router.replace({ pathname: '/sign-in', params: { google: 'failed' } });
    };

    void finish();
  }, [params, session, setGuestMode]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
});
