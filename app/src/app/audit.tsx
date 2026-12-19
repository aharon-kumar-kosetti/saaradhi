import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomNavBar } from '@/components/bottom-nav-bar';
import { PrimaryButton } from '@/components/primary-button';
import { SkeletonList } from '@/components/skeleton-card';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import type { TKey } from '@/i18n/translations';
import { fetchAudit } from '@/lib/auth';
import { useAuth } from '@/lib/api-auth-context';
import { useSettings } from '@/lib/settings-context';
import type { AuditEntry } from '@/types/auth';

const ACTION_KEYS: Record<string, TKey> = {
  'auth.login': 'audit.action.auth.login',
  'auth.login_failed': 'audit.action.auth.login_failed',
  'extract.notice': 'audit.action.extract.notice',
  'review.created': 'audit.action.review.created',
  'review.resolved': 'audit.action.review.resolved',
  'audit.viewed': 'audit.action.audit.viewed',
  'helper.viewed': 'audit.action.helper.viewed',
  'admin.users_viewed': 'audit.action.admin.users_viewed',
  'admin.review_viewed': 'audit.action.admin.review_viewed',
  'share.created': 'audit.action.share.created',
  'share.viewed': 'audit.action.share.viewed',
};

const ROLE_KEYS: Record<string, TKey> = {
  elderly_user: 'account.role.elderly_user',
  family_helper: 'account.role.family_helper',
  admin: 'account.role.admin',
  guest: 'audit.guest',
};

export default function AuditScreen() {
  const { t, language } = useSettings();
  const { user, loading: authLoading } = useAuth();
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<TKey | null>(null);

  const load = useCallback(() => {
    if (!user) {
      setEntries([]);
      setError('audit.onlyAdmin');
      return;
    }
    if (user.role !== 'admin') {
      // The API also returns 403 for this call; we avoid the request and say why.
      setEntries([]);
      setError('audit.onlyAdmin');
      return;
    }
    setError(null);
    setLoading(true);
    fetchAudit(50)
      .then((result) => setEntries(result.entries))
      .catch(() => setError('audit.onlyAdmin'))
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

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

        <Text style={styles.title}>{t('audit.title')}</Text>

        {authLoading || loading ? (
          <SkeletonList count={3} variant="audit" accessibilityLabel={t('audit.loading')} />
        ) : null}
        {error ? <Text style={styles.errorText}>{t(error)}</Text> : null}

        {!loading && !error && entries.length === 0 ? (
          <Text style={styles.rowValue}>{t('audit.empty')}</Text>
        ) : null}

        {entries.map((entry) => (
          <View key={entry.id} style={styles.card}>
            <Text style={styles.action}>{t(ACTION_KEYS[entry.action] ?? 'audit.action.other')}</Text>
            <Text style={styles.rowValue}>
              {t('audit.who')}: {t(ROLE_KEYS[entry.actor_role] ?? 'audit.action.other')}
              {entry.actor_id ? ` · ${entry.actor_id}` : ''}
            </Text>
            <Text style={styles.rowValue}>
              {t('audit.when')}: {new Date(entry.at).toLocaleString(language === 'en' ? 'en-IN' : language)}
            </Text>
          </View>
        ))}

        {user?.role === 'admin' ? (
          <PrimaryButton label={t('audit.refresh')} icon="refresh-outline" variant="secondary" onPress={load} />
        ) : null}
      </ScrollView>
      <BottomNavBar active="audit" />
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
    gap: Spacing.md,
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
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 4,
  },
  action: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.text,
  },
  rowValue: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  errorText: {
    fontSize: Type.body,
    color: '#D32F2F',
  },
});
