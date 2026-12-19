import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import {
  fetchReviewQueue,
  resolveReviewItem,
  type ReviewQueueItem,
  type ReviewResolveLabel,
  type ReviewScamLabel,
} from '@/lib/api';
import { useAuth } from '@/lib/api-auth-context';
import { useSettings } from '@/lib/settings-context';

const LABEL_COLORS: Record<ReviewScamLabel, { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  safe: { bg: '#E8F5E9', fg: '#1B5E20', icon: 'shield-checkmark-outline' },
  suspicious: { bg: '#FFF8E1', fg: '#E65100', icon: 'warning-outline' },
  dangerous: { bg: '#FDECEA', fg: '#B71C1C', icon: 'alert-circle-outline' },
  unsure: { bg: '#EDE7F6', fg: '#4A148C', icon: 'help-circle-outline' },
};

const LANGUAGE_LABELS: Record<ReviewQueueItem['language'], string> = {
  te: 'Telugu (te)',
  hi: 'Hindi (hi)',
  en: 'English (en)',
};

export default function AdminReviewScreen() {
  const { t } = useSettings();
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<ReviewQueueItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin';

  const load = useCallback(() => {
    if (!isAdmin) {
      setItems([]);
      return;
    }
    setError(null);
    setLoading(true);
    fetchReviewQueue()
      .then((result) => {
        setItems(result.entries.filter((entry) => entry.consent === true));
      })
      .catch(() => setError('Could not load the review queue. Check your connection and try again.'))
      .finally(() => setLoading(false));
  }, [isAdmin]);

  useEffect(() => {
    if (!authLoading) {
      load();
    }
  }, [authLoading, load]);

  const handleResolve = async (item: ReviewQueueItem, label: ReviewResolveLabel) => {
    if (resolvingId) return;
    setResolvingId(item.id);
    try {
      await resolveReviewItem(item.id, label);
      setItems((prev) => prev.filter((entry) => entry.id !== item.id));
    } catch {
      Alert.alert('Update failed', 'Could not resolve this review item. Please try again.');
    } finally {
      setResolvingId(null);
    }
  };

  if (authLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator color={Colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={() => router.back()}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={22} color={Colors.primary} />
            <Text style={styles.backLabel}>{t('common.back')}</Text>
          </Pressable>

          <Text style={styles.title}>Admin Review Queue</Text>
          <View style={styles.card}>
            <Text style={styles.errorText}>Access denied. Sign in with an admin account to view this queue.</Text>
          </View>
          <PrimaryButton
            label="Admin Login"
            icon="log-in-outline"
            onPress={() => router.replace('/login?mode=admin')}
          />
        </View>
        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={() => router.back()}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={22} color={Colors.primary} />
            <Text style={styles.backLabel}>{t('common.back')}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Audit Log"
            onPress={() => router.push('/audit')}
            style={({ pressed }) => [styles.auditLink, pressed && styles.pressed]}
          >
            <Ionicons name="document-text-outline" size={20} color={Colors.primary} />
            <Text style={styles.backLabel}>Audit Log</Text>
          </Pressable>
        </View>

        <Text style={styles.title}>Admin Review Queue</Text>

        {loading ? <ActivityIndicator color={Colors.primary} /> : null}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {!loading && !error && items.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.bodyText}>No pending user-consented notices in the review queue.</Text>
          </View>
        ) : null}

        {items.map((item) => {
          const badge = LABEL_COLORS[item.scam_label] ?? LABEL_COLORS.unsure;
          const isBusy = resolvingId === item.id;
          return (
            <View key={item.id} style={styles.card}>
              <View style={styles.metaRow}>
                <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                  <Ionicons name={badge.icon} size={18} color={badge.fg} />
                  <Text style={[styles.badgeText, { color: badge.fg }]}>{item.scam_label.toUpperCase()}</Text>
                </View>
                <Text style={styles.metaText}>{LANGUAGE_LABELS[item.language]}</Text>
              </View>

              <Text style={styles.summary}>{item.summary}</Text>
              <Text style={styles.metaText}>
                Reason: {item.reason} · {new Date(item.created_at).toLocaleString()}
              </Text>

              <View style={styles.actionsRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mark Safe"
                  disabled={isBusy}
                  onPress={() => void handleResolve(item, 'safe')}
                  style={({ pressed }) => [
                    styles.actionButton,
                    styles.safeAction,
                    isBusy && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons name="checkmark-circle-outline" size={18} color="#1B5E20" />
                  <Text style={[styles.actionText, { color: '#1B5E20' }]}>Safe</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mark Suspicious"
                  disabled={isBusy}
                  onPress={() => void handleResolve(item, 'suspicious')}
                  style={({ pressed }) => [
                    styles.actionButton,
                    styles.suspiciousAction,
                    isBusy && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons name="warning-outline" size={18} color="#E65100" />
                  <Text style={[styles.actionText, { color: '#E65100' }]}>Suspicious</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mark Dangerous"
                  disabled={isBusy}
                  onPress={() => void handleResolve(item, 'dangerous')}
                  style={({ pressed }) => [
                    styles.actionButton,
                    styles.dangerousAction,
                    isBusy && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons name="close-circle-outline" size={18} color="#B71C1C" />
                  <Text style={[styles.actionText, { color: '#B71C1C' }]}>Dangerous</Text>
                </Pressable>
              </View>
            </View>
          );
        })}

        <PrimaryButton
          label="Refresh"
          icon="refresh-outline"
          variant="secondary"
          onPress={load}
          disabled={loading}
        />
      </ScrollView>
      <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: Type.touchTarget,
  },
  auditLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: Type.touchTarget,
    paddingHorizontal: Spacing.sm,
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
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.md,
  },
  badgeText: {
    fontSize: Type.small,
    fontWeight: '700',
  },
  summary: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    fontWeight: '600',
    color: Colors.text,
  },
  bodyText: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.muted,
  },
  metaText: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionButton: {
    flex: 1,
    minHeight: Type.touchTarget,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
  },
  safeAction: {
    backgroundColor: '#E8F5E9',
  },
  suspiciousAction: {
    backgroundColor: '#FFF8E1',
  },
  dangerousAction: {
    backgroundColor: '#FDECEA',
  },
  actionText: {
    fontSize: Type.small,
    fontWeight: '700',
  },
  errorText: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: '#D32F2F',
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.5,
  },
  disclaimer: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
    padding: Spacing.lg,
  },
});
