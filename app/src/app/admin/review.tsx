import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedSegmentedSwitch, type SegmentOption } from '@/components/animated-segmented-switch';
import { PrimaryButton } from '@/components/primary-button';
import { SkeletonBlock } from '@/components/skeleton-block';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import {
  ApiError,
  currentApiBaseUrl,
  fetchHealth,
  fetchReviewQueue,
  fetchReviewStats,
  resolveReviewItem,
  type HealthResponse,
  type ReviewLangFilter,
  type ReviewQueueItem,
  type ReviewResolveLabel,
  type ReviewScamLabel,
  type ReviewStats,
  type ReviewStatusFilter,
} from '@/lib/api';
import { useAuth } from '@/lib/api-auth-context';
import { fetchAudit } from '@/lib/auth';
import { useSettings } from '@/lib/settings-context';
import type { AuditEntry } from '@/types/auth';

type DashboardTab = 'queue' | 'audit' | 'system';

const TAB_OPTIONS: readonly SegmentOption<DashboardTab>[] = [
  { value: 'queue', label: 'Review' },
  { value: 'audit', label: 'Audit' },
  { value: 'system', label: 'System' },
];

const STATUS_FILTERS: readonly { value: ReviewStatusFilter; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'resolved', label: 'Resolved' },
];

const LANG_FILTERS: readonly { value: ReviewLangFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'te', label: 'TE' },
  { value: 'hi', label: 'HI' },
  { value: 'en', label: 'EN' },
];

const LABEL_ICONS: Record<ReviewScamLabel, keyof typeof Ionicons.glyphMap> = {
  safe: 'shield-checkmark-outline',
  suspicious: 'warning-outline',
  dangerous: 'alert-circle-outline',
  unsure: 'help-circle-outline',
};

const LANGUAGE_LABELS: Record<ReviewQueueItem['language'], string> = {
  te: 'Telugu (TE)',
  hi: 'Hindi (HI)',
  en: 'English (EN)',
};

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function AdminReviewScreen() {
  const { t } = useSettings();
  const { user, loading: authLoading, signOut } = useAuth();

  const [activeTab, setActiveTab] = useState<DashboardTab>('queue');
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>('pending');
  const [langFilter, setLangFilter] = useState<ReviewLangFilter>('all');

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [stats, setStats] = useState<ReviewStats | null>(null);
  const [items, setItems] = useState<ReviewQueueItem[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin';

  const handleAuthFailure = useCallback(
    async (err: unknown) => {
      if (err instanceof ApiError && (err.code === 'unauthorized' || err.code === 'forbidden')) {
        await signOut();
        router.replace('/login?mode=admin');
        return true;
      }
      return false;
    },
    [signOut],
  );

  const loadDashboard = useCallback(
    async (isPull = false) => {
      if (!isAdmin) return;
      setError(null);
      if (isPull) setRefreshing(true);
      else setLoading(true);

      try {
        const [healthRes, statsRes, queueRes, auditRes] = await Promise.all([
          fetchHealth().catch(() => null),
          fetchReviewStats(),
          fetchReviewQueue(statusFilter, langFilter),
          fetchAudit(50),
        ]);

        setHealth(healthRes);
        setApiOnline(Boolean(healthRes?.status === 'ok'));
        setStats(statsRes);
        setItems(queueRes.entries.filter((entry) => entry.consent === true));
        setAuditEntries(auditRes.entries);
      } catch (err) {
        setApiOnline(false);
        const redirected = await handleAuthFailure(err);
        if (!redirected) {
          setError('Could not reach the Saaradhi API. Check your server connection and retry.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [handleAuthFailure, isAdmin, langFilter, statusFilter],
  );

  useEffect(() => {
    if (!authLoading && isAdmin) {
      void loadDashboard(false);
    }
  }, [authLoading, isAdmin, loadDashboard]);

  const handleResolve = async (item: ReviewQueueItem, label: ReviewResolveLabel) => {
    if (resolvingId) return;
    setResolvingId(item.id);
    try {
      await resolveReviewItem(item.id, label, notesById[item.id]);
      setItems((prev) => prev.filter((entry) => entry.id !== item.id));
      setExpandedId((curr) => (curr === item.id ? null : curr));
      const refreshedStats = await fetchReviewStats().catch(() => null);
      if (refreshedStats) setStats(refreshedStats);
      Alert.alert('Review saved', `Marked as ${label.toUpperCase()}.`);
    } catch (err) {
      const redirected = await handleAuthFailure(err);
      if (!redirected) {
        Alert.alert('Update failed', 'Could not resolve this review item. Please try again.');
      }
    } finally {
      setResolvingId(null);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace('/sign-in');
  };

  if (authLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <SkeletonBlock height={48} />
          <SkeletonBlock height={110} />
          <SkeletonBlock height={160} />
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
            style={styles.iconButton}
          >
            <Ionicons name="arrow-back" size={22} color={Colors.primary} />
            <Text style={styles.actionLinkText}>{t('common.back')}</Text>
          </Pressable>

          <Text style={styles.title}>Admin Dashboard</Text>
          <View style={styles.card}>
            <Text style={styles.errorText}>Access denied. Sign in with a verified admin account.</Text>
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
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void loadDashboard(true);
            }}
            tintColor={Colors.primary}
          />
        }
      >
        {/* Header Bar */}
        <View style={styles.headerRow}>
          <View style={styles.headerTitleBlock}>
            <Text style={styles.title}>Admin Dashboard</Text>
            <View style={styles.statusPill}>
              <View style={[styles.statusDot, apiOnline ? styles.statusDotOnline : styles.statusDotOffline]} />
              <Text style={styles.statusText}>
                {apiOnline === null ? 'Checking API…' : apiOnline ? 'API Live' : 'API Unreachable'}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh dashboard"
              onPress={() => {
                void loadDashboard(false);
              }}
              style={({ pressed }) => [styles.squareIconBtn, pressed && styles.pressed]}
            >
              <Ionicons name="refresh-outline" size={22} color={Colors.primary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign out"
              onPress={() => {
                void handleSignOut();
              }}
              style={({ pressed }) => [styles.signOutBtn, pressed && styles.pressed]}
            >
              <Ionicons name="log-out-outline" size={20} color={Colors.primary} />
              <Text style={styles.actionLinkText}>Sign out</Text>
            </Pressable>
          </View>
        </View>

        {/* Compact 2x2 KPI Summary Grid */}
        <View style={styles.kpiGrid}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setActiveTab('queue');
              setStatusFilter('pending');
            }}
            style={({ pressed }) => [styles.kpiCard, pressed && styles.pressed]}
          >
            <Text style={styles.kpiValue}>{stats ? stats.pending : '—'}</Text>
            <Text style={styles.kpiLabel}>Pending</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setActiveTab('queue');
              setStatusFilter('pending');
            }}
            style={({ pressed }) => [styles.kpiCard, pressed && styles.pressed]}
          >
            <Text style={styles.kpiValue}>{stats ? stats.unsure : '—'}</Text>
            <Text style={styles.kpiLabel}>Unsure</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setActiveTab('queue');
              setStatusFilter('resolved');
            }}
            style={({ pressed }) => [styles.kpiCard, pressed && styles.pressed]}
          >
            <Text style={styles.kpiValue}>{stats ? stats.dangerous : '—'}</Text>
            <Text style={styles.kpiLabel}>Dangerous</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setActiveTab('queue');
              setStatusFilter('resolved');
            }}
            style={({ pressed }) => [styles.kpiCard, pressed && styles.pressed]}
          >
            <Text style={styles.kpiValue}>{stats ? stats.resolvedToday : '—'}</Text>
            <Text style={styles.kpiLabel}>Resolved Today</Text>
          </Pressable>
        </View>

        {/* Organized Tab Navigation */}
        <AnimatedSegmentedSwitch options={TAB_OPTIONS} value={activeTab} onChange={setActiveTab} />

        {/* Error Banner */}
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
            <PrimaryButton
              label="Retry"
              icon="refresh-outline"
              variant="secondary"
              onPress={() => {
                void loadDashboard(false);
              }}
            />
          </View>
        ) : null}

        {/* Loading Skeletons */}
        {loading ? (
          <View style={styles.stack}>
            <SkeletonBlock height={120} />
            <SkeletonBlock height={120} />
          </View>
        ) : null}

        {/* TAB 1: REVIEW QUEUE */}
        {!loading && activeTab === 'queue' ? (
          <View style={styles.stack}>
            <View style={styles.filterRow}>
              {STATUS_FILTERS.map((filter) => {
                const selected = statusFilter === filter.value;
                return (
                  <Pressable
                    key={filter.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setStatusFilter(filter.value)}
                    style={[styles.pill, selected && styles.pillSelected]}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{filter.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.filterRow}>
              {LANG_FILTERS.map((filter) => {
                const selected = langFilter === filter.value;
                return (
                  <Pressable
                    key={filter.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setLangFilter(filter.value)}
                    style={[styles.pill, selected && styles.pillSelected]}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{filter.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {items.length === 0 && !error ? (
              <View style={styles.card}>
                <Text style={styles.bodyText}>
                  {statusFilter === 'pending'
                    ? 'All caught up — no pending reviews.'
                    : 'No resolved consented reviews match this filter.'}
                </Text>
              </View>
            ) : null}

            {items.map((item) => {
              const isResolving = resolvingId === item.id;
              const isExpanded = expandedId === item.id;
              return (
                <Animated.View
                  key={item.id}
                  exiting={FadeOut.duration(180)}
                  layout={LinearTransition.duration(180)}
                  style={styles.card}
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.badge}>
                      <Ionicons name={LABEL_ICONS[item.scam_label]} size={18} color={Colors.primary} />
                      <Text style={styles.badgeText}>{item.scam_label.toUpperCase()}</Text>
                    </View>
                    <Text style={styles.metaText}>
                      {LANGUAGE_LABELS[item.language]} · {formatRelativeTime(item.created_at)}
                    </Text>
                  </View>

                  <Text style={styles.bodyText}>{item.summary}</Text>

                  <View style={styles.tagRow}>
                    <View style={styles.reasonTag}>
                      <Text style={styles.reasonTagText}>{item.reason}</Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setExpandedId(isExpanded ? null : item.id)}
                      style={styles.expandBtn}
                    >
                      <Text style={styles.actionLinkText}>{isExpanded ? 'Hide note' : 'Add note'}</Text>
                    </Pressable>
                  </View>

                  {isExpanded ? (
                    <TextInput
                      value={notesById[item.id] ?? ''}
                      onChangeText={(text) => setNotesById((prev) => ({ ...prev, [item.id]: text }))}
                      placeholder="Optional reviewer note (no PII)"
                      placeholderTextColor={Colors.muted}
                      style={styles.noteInput}
                      maxLength={240}
                    />
                  ) : null}

                  {item.reviewer_note && !isExpanded ? (
                    <Text style={styles.metaText}>Note: {item.reviewer_note}</Text>
                  ) : null}

                  {item.status === 'open' ? (
                    <View style={styles.actionsRow}>
                      {(['safe', 'suspicious', 'dangerous'] as const).map((label) => (
                        <Pressable
                          key={label}
                          accessibilityRole="button"
                          accessibilityLabel={`Mark ${label}`}
                          disabled={isResolving}
                          onPress={() => {
                            void handleResolve(item, label);
                          }}
                          style={({ pressed }) => [
                            styles.resolveButton,
                            pressed && styles.pressed,
                            isResolving && styles.disabled,
                          ]}
                        >
                          <Text style={styles.resolveLabel}>
                            {isResolving ? '…' : label.charAt(0).toUpperCase() + label.slice(1)}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </Animated.View>
              );
            })}
          </View>
        ) : null}

        {/* TAB 2: AUDIT LOGS */}
        {!loading && activeTab === 'audit' ? (
          <View style={styles.stack}>
            {auditEntries.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.bodyText}>No audit log entries recorded yet.</Text>
              </View>
            ) : null}

            {auditEntries.map((entry) => (
              <View key={entry.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.badge}>
                    <Ionicons name="document-text-outline" size={16} color={Colors.primary} />
                    <Text style={styles.badgeText}>{entry.action}</Text>
                  </View>
                  <Text style={styles.metaText}>{formatRelativeTime(entry.at)}</Text>
                </View>
                <Text style={styles.metaText}>
                  Actor: {entry.actor_role}
                  {entry.actor_id ? ` · ${entry.actor_id}` : ''}
                </Text>
                {entry.target_type || entry.target_id ? (
                  <Text style={styles.metaText}>
                    Target: {entry.target_type ?? 'item'}
                    {entry.target_id ? ` · ${entry.target_id}` : ''}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {/* TAB 3: SYSTEM & REGISTRY */}
        {!loading && activeTab === 'system' ? (
          <View style={styles.stack}>
            <View style={styles.card}>
              <Text style={styles.sectionHeading}>API Health</Text>
              <Text style={styles.bodyText}>
                Status: {health ? `${health.status.toUpperCase()} (${health.service} v${health.version})` : 'Unavailable'}
              </Text>
              <Text style={styles.metaText}>Connected URL: {currentApiBaseUrl()}</Text>
              <PrimaryButton
                label="Server Settings"
                icon="settings-outline"
                variant="secondary"
                onPress={() => router.push('/server')}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionHeading}>Trusted Registry</Text>
              <Text style={styles.bodyText}>
                Verified domains/entries loaded: {stats ? stats.registryCount : '—'}
              </Text>
              <Text style={styles.metaText}>
                Consent enforcement: Only user_consented = true rows are accessible.
              </Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </ScrollView>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerTitleBlock: {
    flex: 1,
    gap: Spacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    fontSize: Type.heading,
    fontWeight: '800',
    color: Colors.text,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  statusDotOnline: {
    backgroundColor: Colors.primary,
  },
  statusDotOffline: {
    backgroundColor: Colors.muted,
  },
  statusText: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.muted,
  },
  squareIconBtn: {
    width: Type.touchTarget,
    height: Type.touchTarget,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutBtn: {
    minHeight: Type.touchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  iconButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: Type.touchTarget,
  },
  actionLinkText: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    minHeight: 84,
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  kpiValue: {
    fontSize: Type.heading,
    fontWeight: '800',
    color: Colors.primary,
  },
  kpiLabel: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.muted,
  },
  stack: {
    gap: Spacing.md,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  pill: {
    minHeight: Type.touchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.card,
  },
  pillSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  pillText: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.text,
  },
  pillTextSelected: {
    color: Colors.background,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  badgeText: {
    fontSize: Type.small,
    fontWeight: '800',
    color: Colors.primary,
  },
  metaText: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  bodyText: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.text,
  },
  sectionHeading: {
    fontSize: Type.body,
    fontWeight: '800',
    color: Colors.text,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  reasonTag: {
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  reasonTagText: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.muted,
  },
  expandBtn: {
    minHeight: Type.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  noteInput: {
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.muted,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: Type.body,
    color: Colors.text,
    minHeight: Type.touchTarget,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  resolveButton: {
    flex: 1,
    minHeight: Type.touchTarget,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  resolveLabel: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  errorBanner: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  errorText: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.primary,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.5,
  },
  disclaimer: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
});
