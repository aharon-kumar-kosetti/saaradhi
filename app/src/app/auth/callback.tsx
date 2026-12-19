import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/tokens';
import { useAuth } from '@/lib/auth-context';

/**
 * Fallback route for `saaradhi://auth/callback` deep links. With Firebase Auth, Google Sign-In
 * completes via the native Google picker and `signInWithCredential`, so any stray callback deep
 * link simply routes to Home when signed in or back to Sign In.
 */
export default function AuthCallbackScreen() {
  const { session, initializing } = useAuth();

  useEffect(() => {
    if (initializing) return;
    router.replace(session ? '/home' : '/sign-in');
  }, [initializing, session]);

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
