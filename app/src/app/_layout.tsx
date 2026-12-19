import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { ErrorBoundary } from '@/components/error-boundary';
import FloatingVoiceAssistant from '@/components/floating-voice-assistant';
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
            <Stack screenOptions={{ headerShown: false }} />
          </ErrorBoundary>
          <FloatingVoiceAssistant />
        </ApiAuthProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}
