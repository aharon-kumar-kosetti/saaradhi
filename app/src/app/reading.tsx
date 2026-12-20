import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedStepProgress } from '@/components/animated-step-progress';
import { LoadingAnimation } from '@/components/loading-animation';
import { PrimaryButton } from '@/components/primary-button';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import { ApiError, extractFile, type ApiErrorCode } from '@/lib/api';
import type { TKey } from '@/i18n/translations';
import { clearPendingFile, peekPendingFile } from '@/lib/pending-file';
import { clearPendingExtraction, setPendingExtraction } from '@/lib/pending-extraction';
import { useSettings } from '@/lib/settings-context';

const ERROR_KEYS: Record<ApiErrorCode, Parameters<ReturnType<typeof useSettings>['t']>[0]> = {
  not_configured: 'error.not_configured',
  unreadable: 'error.unreadable',
  too_large: 'error.too_large',
  unsupported_type: 'error.unsupported_type',
  upstream_unavailable: 'error.upstream_unavailable',
  invalid_response: 'error.invalid_response',
  offline: 'error.offline',
  server_error: 'error.upstream_unavailable',
  unauthorized: 'error.upstream_unavailable',
  forbidden: 'error.upstream_unavailable',
  rate_limited: 'error.upstream_unavailable',
  invalid_credentials: 'error.upstream_unavailable',
  auth_not_configured: 'error.upstream_unavailable',
};

type State =
  | { status: 'reading' }
  | { status: 'failed'; code: ApiErrorCode | 'no_file'; detail?: string };

// Steps shown while waiting, so a long read feels alive rather than stuck.
const STEP_KEYS: TKey[] = ['reading.step1', 'reading.step2', 'reading.step3', 'reading.step4'];
const STEP_DELAY_MS = 2500;

/** Uploads one notice, then hands the result to the confirm screen. Never stores the file. */
export default function ReadingScreen() {
  const { t } = useSettings();
  const fallbackNameRef = useRef(t('documentType.notice'));

  const [state, setState] = useState<State>({ status: 'reading' });
  const [step, setStep] = useState(0);
  const isReading = state.status === 'reading';

  useEffect(() => {
    if (!isReading) return;
    const timer = setInterval(() => {
      setStep((current) => (current + 1) % STEP_KEYS.length);
    }, STEP_DELAY_MS);
    return () => clearInterval(timer);
  }, [isReading]);

  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    controllerRef.current = controller;

    const run = async () => {
      try {
        const file = peekPendingFile();
        if (!file) {
          if (active) setState({ status: 'failed', code: 'no_file' });
          return;
        }

        const fileName = file.name || fallbackNameRef.current;
        const result = await extractFile(file, controller.signal);
        if (!active || controller.signal.aborted) return;
        clearPendingFile();
        setPendingExtraction({ fileName, result });

        if (active) {
          try {
            router.replace('/confirm');
          } catch {
            clearPendingExtraction();
            setState({ status: 'failed', code: 'invalid_response' });
          }
        }
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        clearPendingFile();
        setState({
          status: 'failed',
          code: error instanceof ApiError ? error.code : 'offline',
          detail: error instanceof ApiError ? error.detail : (error as Error)?.message,
        });
      }
    };

    void run();
    return () => {
      active = false;
      controller.abort();
      if (controllerRef.current === controller) controllerRef.current = null;
    };
  }, []);

  const goHome = () => {
    controllerRef.current?.abort();
    clearPendingFile();
    router.replace('/home');
  };

  if (state.status === 'reading') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <LoadingAnimation />
          <Text style={styles.title}>{t('reading.reading')}</Text>
          <AnimatedStepProgress
            steps={STEP_KEYS.map((key) => t(key))}
            currentStep={step}
          />
          <Text style={styles.body}>{t('reading.readingHint')}</Text>
          <View style={styles.actions}>
            <PrimaryButton
              label={t('common.back')}
              icon="arrow-back"
              variant="secondary"
              onPress={goHome}
            />
          </View>
        </View>
        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </SafeAreaView>
    );
  }

  const message =
    state.code === 'no_file' ? t('reading.noFile') : t(ERROR_KEYS[state.code]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Ionicons name="alert-circle" size={48} color={Colors.muted} />
        <Text style={styles.title}>{t('reading.failedTitle')}</Text>
        <Text style={styles.body}>{message}</Text>
        {__DEV__ && state.detail ? <Text style={styles.detail}>dev: {state.detail}</Text> : null}

        <View style={styles.actions}>
          <PrimaryButton label={t('common.back')} icon="arrow-back" onPress={goHome} />
        </View>
      </View>
      <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
    padding: Spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  title: {
    fontSize: Type.heading,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  body: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.muted,
    textAlign: 'center',
  },
  detail: {
    fontSize: 12,
    color: Colors.muted,
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: Spacing.md,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  disclaimer: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
    padding: Spacing.lg,
  },
});
