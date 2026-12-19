import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/tokens';
import { useAuth } from '@/lib/auth-context';
import { completeBrowserSignIn } from '@/lib/google-auth';
import { useSettings } from '@/lib/settings-context';

/**
 * Handles `exp://.../--/auth/callback` and `saaradhi://auth/callback` deep links when Android
 * routes the browser redirect straight to the app (or restarts Expo Go while consent was open).
 */
export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{
    id_token?: string;
    state?: string;
    error?: string;
    error_description?: string;
  }>();
  const { session, initializing } = useAuth();
  const { setGuestMode } = useSettings();
  const handled = useRef(false);

  useEffect(() => {
    if (initializing || handled.current) return;
    handled.current = true;

    const finish = async () => {
      if (session) {
        await setGuestMode(false);
        router.replace('/home');
        return;
      }

      const query = Object.entries(params)
        .filter(([, value]) => typeof value === 'string' && value.length > 0)
        .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
        .join('&');
      const callbackUrl =
        query.includes('id_token=') || query.includes('error=')
          ? `saaradhi://auth/callback?${query}`
          : ((await Linking.getInitialURL()) ?? `saaradhi://auth/callback?${query}`);

      const result = await completeBrowserSignIn(callbackUrl);
      if (result.ok) {
        await setGuestMode(false);
        router.replace('/home');
        return;
      }
      if (result.reason === 'cancelled') router.replace('/sign-in');
      else router.replace({ pathname: '/sign-in', params: { google: 'failed' } });
    };

    void finish();
  }, [initializing, params, session, setGuestMode]);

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
