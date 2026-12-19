import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { ErrorBoundary } from '@/components/error-boundary';
import FloatingVoiceAssistant from '@/components/floating-voice-assistant';
import { Colors } from '@/constants/tokens';
import { AuthProvider } from '@/lib/auth-context';
import { AuthProvider as ApiAuthProvider } from '@/lib/api-auth-context';
import { subscribeNotificationResponses } from '@/lib/reminders';
import { SettingsProvider } from '@/lib/settings-context';

function ReminderNavigation() {
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    subscribeNotificationResponses((noticeId) => {
      router.push({ pathname: '/my-notice/[id]', params: { id: noticeId } });
    }).then((cleanup) => {
      if (active) unsubscribe = cleanup;
      else cleanup();
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return null;
}

export default function RootLayout() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <ApiAuthProvider>
          <ReminderNavigation />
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
          <FloatingVoiceAssistant />
        </ApiAuthProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}
