import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomNavBar } from '@/components/bottom-nav-bar';
import { LocalNoticeCard } from '@/components/local-notice-card';
import { AnimatedPressable } from '@/components/motion';
import { PrimaryButton } from '@/components/primary-button';
import { SkeletonList } from '@/components/skeleton-card';
import { GENTLE_FADE_OUT, SMOOTH_LAYOUT, STAGGER_ENTER } from '@/constants/motion';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import { currentApiBaseUrl, testApiUrl, type PickedFile } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { loadLocalNotices, type LocalNotice } from '@/lib/local-notices';
import { clearPendingFile, setPendingFile } from '@/lib/pending-file';
import {
  openAppSettings,
  pickImageFile,
  pickPdfFile,
  type PickerFailureReason,
} from '@/lib/pick-file';
import { useSettings } from '@/lib/settings-context';
import { CURRENT_CONSENT_VERSION } from '@/lib/storage';

export default function HomeScreen() {
  const { t, settings } = useSettings();
  const consented = settings.consentVersion >= CURRENT_CONSENT_VERSION;
  const [notices, setNotices] = useState<LocalNotice[]>([]);
  const [noticesLoading, setNoticesLoading] = useState(true);
  const [serverReachable, setServerReachable] = useState<boolean | null>(null);
  const [picking, setPicking] = useState(false);
  const pickingRef = useRef(false);

  // Release any leftover picked file buffer and reload saved notices whenever Home gains focus.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      clearPendingFile();
      loadLocalNotices()
        .then((loaded) => {
          if (active) {
            setNotices(loaded);
            setNoticesLoading(false);
          }
        })
        .catch(() => {
          if (active) {
            setNotices([]);
            setNoticesLoading(false);
          }
        });
      return () => {
        active = false;
      };
    }, []),
  );

  // A compiled APK may start with an unreachable server address; show a clear way to fix it.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      testApiUrl(currentApiBaseUrl())
        .then((ok) => {
          if (active) setServerReachable(ok);
        })
        .catch(() => {
          if (active) setServerReachable(false);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const showPickFailure = (reason: PickerFailureReason) => {
    if (reason === 'permission_blocked') {
      Alert.alert(t('notice.cameraOff'), undefined, [
        { text: t('common.close'), style: 'cancel' },
        { text: t('notice.openSettings'), onPress: () => void openAppSettings() },
      ]);
      return;
    }
    const messageKey = {
      permission_denied: 'notice.cameraOff',
      camera_unavailable: 'notice.cameraUnavailable',
      empty: 'notice.fileEmpty',
      too_large: 'error.too_large',
      unsupported_type: 'error.unsupported_type',
      unreadable: 'error.unreadable',
      picker_error: 'notice.filePickFailed',
    } as const;
    Alert.alert(t(messageKey[reason]));
  };

  const goToReading = (file: PickedFile) => {
    setPendingFile(file);
    router.push('/reading');
  };

  const runPicker = async (picker: () => ReturnType<typeof pickPdfFile>) => {
    if (!consented) {
      router.push('/consent');
      return;
    }
    if (pickingRef.current) return;
    pickingRef.current = true;
    setPicking(true);
    try {
      const result = await picker();
      if ('canceled' in result) return;
      if (!result.ok) {
        showPickFailure(result.reason);
        return;
      }
      goToReading(result.file);
    } catch {
      showPickFailure('picker_error');
    } finally {
      pickingRef.current = false;
      setPicking(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.appName}>{t('app.name')}</Text>
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel={t('common.settings')}
            scaleTo={0.96}
            onPress={() => router.push('/settings')}
            style={styles.settingsButton}
          >
            <Ionicons name="settings-outline" size={24} color={Colors.primary} />
            <Text style={styles.settingsLabel}>{t('common.settings')}</Text>
          </AnimatedPressable>
        </View>

        <View style={styles.actions}>
          <PrimaryButton
            label={t('home.scan')}
            icon="camera"
            disabled={picking}
            onPress={() => void runPicker(() => pickImageFile(true))}
            accessibilityHint={t('consent.point1')}
          />
          {!consented ? <Text style={styles.noticeBanner}>{t('consent.needed')}</Text> : null}

          <View style={styles.secondaryRow}>
            <View style={styles.secondaryItem}>
              <PrimaryButton
                label={t('home.gallery')}
                icon="images-outline"
                variant="secondary"
                disabled={picking}
                onPress={() => void runPicker(() => pickImageFile(false))}
              />
            </View>
            <View style={styles.secondaryItem}>
              <PrimaryButton
                label={t('home.pdf')}
                icon="document-text-outline"
                variant="secondary"
                disabled={picking}
                onPress={() => void runPicker(pickPdfFile)}
              />
            </View>
          </View>

          <PrimaryButton
            label={t('home.voiceForm')}
            icon="mic-outline"
            variant="secondary"
            onPress={() => router.push('/forms')}
          />

        </View>

        {serverReachable === false ? (
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel={t('home.serverOffline')}
            scaleTo={0.98}
            onPress={() => router.push('/server')}
            style={styles.serverBanner}
          >
            <Ionicons name="cloud-offline-outline" size={24} color="#D32F2F" />
            <Text style={styles.serverBannerText}>{t('home.serverOffline')}</Text>
          </AnimatedPressable>
        ) : null}

        <View style={styles.recent}>
          <View style={styles.recentHeader}>
            <Text style={styles.sectionTitle}>{t('home.myNotices')}</Text>
          </View>

          {noticesLoading ? (
            <SkeletonList count={2} variant="notice" accessibilityLabel={t('myNotice.loading')} />
          ) : notices.length === 0 ? (
            <Text style={styles.emptyText}>{t('home.myNoticesEmpty')}</Text>
          ) : (
            notices.map((notice, index) => (
              <Animated.View
                key={notice.id}
                entering={STAGGER_ENTER(index)}
                exiting={GENTLE_FADE_OUT}
                layout={SMOOTH_LAYOUT}
              >
                <LocalNoticeCard
                  notice={notice}
                  title={
                    notice.fields.department ??
                    t(notice.fields.category ? `category.${notice.fields.category}` : 'category.other')
                  }
                  meta={notice.fields.category ? t(`category.${notice.fields.category}`) : t('category.other')}
                  sourceText={t('myNotice.sourceRead')}
                  dueLabel={t('notice.dueDate')}
                  dueText={notice.fields.due_date ? formatDate(notice.fields.due_date) : null}
                  onPress={() =>
                    router.push({ pathname: '/my-notice/[id]', params: { id: notice.id } })
                  }
                />
              </Animated.View>
            ))
          )}
        </View>

        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </ScrollView>

      <BottomNavBar active="home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  appName: {
    fontSize: Type.heading,
    fontWeight: '700',
    color: Colors.primary,
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: Type.touchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
  },
  settingsLabel: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  pressed: {
    opacity: 0.85,
  },
  actions: {
    gap: Spacing.md,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  secondaryItem: {
    flex: 1,
  },
  noticeBanner: {
    fontSize: Type.small,
    color: '#D32F2F',
  },
  serverBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Type.touchTarget,
    backgroundColor: '#FDECEA',
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  serverBannerText: {
    flex: 1,
    fontSize: Type.small,
    lineHeight: 22,
    fontWeight: '600',
    color: '#D32F2F',
  },
  recent: {
    gap: Spacing.md,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.text,
  },
  emptyText: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  disclaimer: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
    padding: Spacing.lg,
  },
});
