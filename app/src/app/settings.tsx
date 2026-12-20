import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomNavBar } from '@/components/bottom-nav-bar';
import { AnimatedSegmentedSwitch } from '@/components/motion';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import { LANGUAGE_NAMES } from '@/i18n/translations';
import type { Language } from '@/types/notice';
import { currentApiBaseUrl } from '@/lib/api';
import { useAuth as useApiAuth } from '@/lib/api-auth-context';
import { useAuth } from '@/lib/auth-context';
import { maskPhone } from '@/lib/countries';
import { cancelAllReminders } from '@/lib/reminders';
import { useSettings } from '@/lib/settings-context';
import { displayAccountIdentifier } from '@/lib/username-auth';

const LANGUAGE_OPTIONS: { value: Language; label: string }[] = [
  { value: 'te', label: LANGUAGE_NAMES.te },
  { value: 'hi', label: LANGUAGE_NAMES.hi },
  { value: 'en', label: LANGUAGE_NAMES.en },
];

export default function SettingsScreen() {
  const { t, language, setLanguage, deleteAllData, setGuestMode } = useSettings();
  const { session, user, signOut, configured } = useAuth();
  const { user: apiUser } = useApiAuth();
  const version = Constants.expoConfig?.version ?? '—';
  const [serverUrl, setServerUrl] = useState(() => currentApiBaseUrl());
  const [deleting, setDeleting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setServerUrl(currentApiBaseUrl());
    }, []),
  );

  const confirmSignOut = () => {
    Alert.alert(t('settings.signOutTitle'), t('settings.signOutBody'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('settings.signOut'),
        style: 'destructive',
        onPress: () => {
          void signOut()
            .then(() => setGuestMode(false))
            .then(() => router.replace('/sign-in'));
        },
      },
    ]);
  };

  const runDeleteAll = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await cancelAllReminders();
      await deleteAllData();
      router.replace('/language');
    } catch {
      Alert.alert(t('settings.deleteData'), t('account.errGeneric'));
    } finally {
      setDeleting(false);
    }
  };

  const confirmDelete = () => {
    if (deleting) return;
    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined' && typeof window.confirm === 'function'
          ? window.confirm(`${t('settings.deleteTitle')}\n\n${t('settings.deleteBody')}`)
          : true;
      if (confirmed) {
        void runDeleteAll();
      }
      return;
    }

    Alert.alert(t('settings.deleteTitle'), t('settings.deleteBody'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('settings.delete'),
        style: 'destructive',
        onPress: () => {
          void runDeleteAll();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
          style={styles.back}
        >
          <Ionicons name="arrow-back" size={22} color={Colors.primary} />
          <Text style={styles.backLabel}>{t('common.back')}</Text>
        </Pressable>

        <Text style={styles.title}>{t('settings.title')}</Text>

        {session ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('settings.account')}</Text>
            {user?.displayName ? <Text style={styles.rowLabel}>{user.displayName}</Text> : null}
            <Text style={styles.rowValue}>
              {user?.phoneNumber
                ? maskPhone(user.phoneNumber)
                : (displayAccountIdentifier(user?.email) ?? t('settings.account'))}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('settings.signOut')}
              onPress={confirmSignOut}
              style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}
            >
              <Ionicons name="log-out-outline" size={22} color={Colors.primary} />
              <Text style={styles.signOutLabel}>{t('settings.signOut')}</Text>
            </Pressable>
          </View>
        ) : configured ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('settings.signIn')}
            onPress={() => router.push('/sign-in')}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Ionicons name="person-circle-outline" size={24} color={Colors.primary} />
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>{t('settings.signIn')}</Text>
              <Text style={styles.rowValue}>{t('settings.guest')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={Colors.muted} />
          </Pressable>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('settings.language')}</Text>
          <AnimatedSegmentedSwitch
            options={LANGUAGE_OPTIONS}
            value={language}
            onChange={(nextLang) => void setLanguage(nextLang)}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('settings.server')}
          onPress={() => router.push('/server')}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Ionicons name="server-outline" size={24} color={Colors.primary} />
          <View style={styles.rowText}>
            <Text style={styles.rowLabel}>{t('settings.server')}</Text>
            <Text style={styles.rowValue}>{serverUrl}</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={Colors.muted} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('account.role')}
          onPress={() => router.push('/login')}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Ionicons name="shield-checkmark-outline" size={24} color={Colors.primary} />
          <View style={styles.rowText}>
            <Text style={styles.rowLabel}>{t('account.role')}</Text>
            <Text style={styles.rowValue}>{apiUser ? apiUser.name : t('account.signedOut')}</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={Colors.muted} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('onboarding.replay')}
          onPress={() => router.push({ pathname: '/onboarding', params: { next: 'back' } })}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Ionicons name="book-outline" size={24} color={Colors.primary} />
          <View style={styles.rowText}>
            <Text style={styles.rowLabel}>{t('onboarding.replay')}</Text>
            <Text style={styles.rowValue}>{t('onboarding.replaySub')}</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={Colors.muted} />
        </Pressable>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('settings.privacy')}</Text>
          <Text style={styles.cardBody}>{t('settings.privacyBody')}</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('settings.deleteData')}
          disabled={deleting}
          onPress={confirmDelete}
          style={({ pressed }) => [styles.row, styles.danger, (pressed || deleting) && styles.pressed]}
        >
          <Ionicons name="trash-outline" size={24} color="#D32F2F" />
          <Text style={[styles.rowLabel, styles.dangerText]}>{t('settings.deleteData')}</Text>
        </Pressable>

        <Text style={styles.version}>
          {t('settings.version')}: {version}
        </Text>
        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </ScrollView>

      <BottomNavBar active="settings" />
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
    gap: Spacing.lg,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: Type.touchTarget,
    alignSelf: 'flex-start',
  },
  backLabel: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  title: {
    fontSize: Type.heading,
    fontWeight: '700',
    color: Colors.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Type.primaryButtonHeight,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  pressed: {
    opacity: 0.85,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    fontSize: Type.body,
    fontWeight: '600',
    color: Colors.text,
  },
  rowValue: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardTitle: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.text,
  },
  cardBody: {
    fontSize: Type.small,
    lineHeight: 22,
    color: Colors.text,
  },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: Type.touchTarget,
  },
  signOutLabel: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.primary,
  },
  danger: {
    backgroundColor: '#FDECEA',
  },
  dangerText: {
    color: '#D32F2F',
  },
  version: {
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
