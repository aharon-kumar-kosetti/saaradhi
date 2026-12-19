import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { ErrorBoundary } from '@/components/error-boundary';
import { AuthProvider } from '@/lib/auth-context';
import { AuthProvider as ApiAuthProvider } from '@/lib/api-auth-context';
import { SettingsProvider } from '@/lib/settings-context';

export default function RootLayout() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <ApiAuthProvider>
        <StatusBar style="dark" />
        <ErrorBoundary>
          <Stack screenOptions={{ headerShown: false }} />
        </ErrorBoundary>
        </ApiAuthProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}
