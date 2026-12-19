import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { ErrorBoundary } from '@/components/error-boundary';
import { Colors } from '@/constants/tokens';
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
            <Stack
              screenOptions={{
                headerShown: false,
                animation: 'fade',
                animationDuration: 220,
                contentStyle: { backgroundColor: Colors.background },
              }}
            >
              <Stack.Screen
                name="home"
                options={{ animation: 'fade', animationDuration: 200 }}
              />
              <Stack.Screen
                name="forms"
                options={{ animation: 'fade', animationDuration: 200 }}
              />
              <Stack.Screen
                name="settings"
                options={{ animation: 'fade', animationDuration: 200 }}
              />
              <Stack.Screen
                name="audit"
                options={{ animation: 'fade', animationDuration: 200 }}
              />
              <Stack.Screen
                name="reading"
                options={{ animation: 'fade_from_bottom', animationDuration: 240 }}
              />
              <Stack.Screen
                name="confirm"
                options={{ animation: 'slide_from_right', animationDuration: 240 }}
              />
              <Stack.Screen
                name="my-notice/[id]"
                options={{ animation: 'slide_from_right', animationDuration: 240 }}
              />
              <Stack.Screen
                name="guide/[id]"
                options={{ animation: 'slide_from_right', animationDuration: 240 }}
              />
              <Stack.Screen
                name="forms/[code]"
                options={{ animation: 'slide_from_right', animationDuration: 240 }}
              />
            </Stack>
          </ErrorBoundary>
        </ApiAuthProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}
