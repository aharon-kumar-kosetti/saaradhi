import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ExplanationCard } from '@/components/explanation-card';
import { FormGuideCard } from '@/components/form-guide-card';
import { PrimaryButton } from '@/components/primary-button';
import { ScamBadge } from '@/components/scam-badge';
import { SkeletonCard } from '@/components/skeleton-card';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import { SCAM_LABEL_KEY, type TKey } from '@/i18n/translations';
import { parseDateInput, toDateInput } from '@/lib/date-input';
import { formatAmount, formatDate } from '@/lib/format';
import {
  deleteLocalNotice,
  findLocalNotice,
  saveLocalNotice,
  type LocalNotice,
} from '@/lib/local-notices';
import { checkOnline, toStoredOnline } from '@/lib/online';
import { checkScam, toStoredScam } from '@/lib/scam';
import { openAppSettings } from '@/lib/pick-file';
import { autoScheduleReminders, cancelReminders } from '@/lib/reminders';
import { useSettings } from '@/lib/settings-context';
import { isScamReason, type ScamReasonCode } from '@/types/scam';

const WARNING_KEYS: Record<string, TKey> = {
  suspicious_link: 'warning.suspicious_link',
  urgent_language: 'warning.urgent_language',
  nothing_found: 'warning.nothing_found',
  amount_missing: 'warning.amount_missing',
};

const DUE_STATUS_KEYS: Record<string, TKey> = {
  expired: 'online.due_expired',
  due_soon: 'online.due_due_soon',
  active: 'online.due_active',
  unknown: 'online.due_unknown',
};

const AGE_KEYS: Record<string, TKey> = {
  new: 'online.age_new',
  old: 'online.age_old',
  unknown: 'online.age_unknown',
};

const LEGITIMACY_KEYS: Record<string, TKey> = {
  legit: 'online.legit_legit',
  suspicious: 'online.legit_suspicious',
  fraud: 'online.legit_fraud',
  unknown: 'online.legit_unknown',
};

export default function MyNoticeScreen() {
  const { t, language } = useSettings();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [notice, setNotice] = useState<LocalNotice | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [editingDate, setEditingDate] = useState(false);
  const [dueDateInput, setDueDateInput] = useState('');
  const [dateError, setDateError] = useState(false);
  const [savingDate, setSavingDate] = useState(false);

  useEffect(() => {
    let active = true;
    if (!id) {
      setLoading(false);
      return;
    }
    findLocalNotice(id).then((found) => {
      if (!active) return;
      setNotice(found ?? null);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id]);

  const recheck = async () => {
    if (!notice) return;
    setChecking(true);
    const [verdict, online] = await Promise.all([
      checkScam({ fields: notice.fields, warnings: notice.warnings }),
      checkOnline(notice.fields, language),
    ]);
    if (!verdict && !online) {
      setChecking(false);
      Alert.alert(t('scam.checkFailed'));
      return;
    }
    const updated: LocalNotice = {
      ...notice,
      scam: verdict ? toStoredScam(verdict) : notice.scam,
      online: online ? toStoredOnline(online) : notice.online,
    };
    setNotice(updated);
    await saveLocalNotice(updated);
    setChecking(false);
  };

  const startEditDueDate = () => {
    if (!notice) return;
    setDueDateInput(toDateInput(notice.fields.due_date));
    setDateError(false);
    setEditingDate(true);
  };

  const saveDueDate = async () => {
    if (!notice || savingDate) return;
    const trimmed = dueDateInput.trim();
    const parsedDate = trimmed ? parseDateInput(trimmed) : null;
    if (trimmed && !parsedDate) {
      setDateError(true);
      return;
    }
    setDateError(false);
    setSavingDate(true);

    const schedule = await autoScheduleReminders({
      noticeId: notice.id,
      dueDate: parsedDate,
      previousIds: notice.reminderIds,
      content: (days, dueDate) => ({
        title: t('reminder.title'),
        body:
          days === 0
            ? `${t('reminder.today')} ${formatDate(dueDate)}`
            : `${t('reminder.soon')} ${days} ${t('guide.daysBefore')} — ${formatDate(dueDate)}`,
      }),
    });

    if (parsedDate && schedule === null) {
      Alert.alert(t('guide.reminderPermission'), undefined, [
        { text: t('common.close'), style: 'cancel' },
        { text: t('notice.openSettings'), onPress: () => void openAppSettings() },
      ]);
    }

    const updated: LocalNotice = {
      ...notice,
      fields: { ...notice.fields, due_date: parsedDate },
      reminderOffsets: schedule ? schedule.offsets : notice.reminderOffsets,
      reminderIds: schedule ? schedule.ids : notice.reminderIds,
    };
    try {
      await saveLocalNotice(updated);
      setNotice(updated);
      setEditingDate(false);
    } catch {
      Alert.alert(t('confirm.saveFailed'));
    } finally {
      setSavingDate(false);
    }
  };

  const confirmDelete = () => {
    if (!id || !notice) return;
    Alert.alert(t('myNotice.delete'), t('myNotice.deleteBody'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('settings.delete'),
        style: 'destructive',
        onPress: () => {
          // Deleting the notice must also stop its reminders, or the phone keeps nagging.
          void cancelReminders(notice.reminderIds).then(() =>
            deleteLocalNotice(id).then(() => router.replace('/home')),
          );
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Text style={styles.body}>{t('myNotice.loading')}</Text>
          <SkeletonCard variant="detail" accessibilityLabel={t('myNotice.loading')} />
          <SkeletonCard variant="notice" />
        </View>
      </SafeAreaView>
    );
  }

  if (!notice) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Text style={styles.body}>{t('myNotice.notFound')}</Text>
          <PrimaryButton label={t('common.back')} icon="arrow-back" onPress={() => router.replace('/home')} />
        </View>
      </SafeAreaView>
    );
  }

  const { fields } = notice;
  const isForm = fields.document_type === 'form';
  const title = fields.department ?? t(fields.category ? `category.${fields.category}` : 'category.other');

  const rows: { label: string; value: string }[] = [];
  if (fields.department) rows.push({ label: t('notice.department'), value: fields.department });
  if (fields.category) rows.push({ label: t('notice.category'), value: t(`category.${fields.category}`) });
  if (fields.amount != null) rows.push({ label: t('notice.amount'), value: formatAmount(fields.amount) });
  if (fields.due_date) rows.push({ label: t('notice.dueDate'), value: formatDate(fields.due_date) });
  if (notice.reminderOffsets.length > 0) {
    rows.push({
      label: t('myNotice.reminders'),
      value: notice.reminderOffsets
        .map((days) => (days === 0 ? t('guide.onDueDay') : `${days} ${t('guide.daysBefore')}`))
        .join(', '),
    });
  }
  if (fields.reference_number) {
    rows.push({ label: t('notice.reference'), value: fields.reference_number });
  }

  const warnings = Array.from(new Set(notice.warnings))
    .map((code) => WARNING_KEYS[code])
    .filter((key): key is TKey => Boolean(key));

  const reasonText = (code: string): string =>
    isScamReason(code) ? t(`reason.${code as ScamReasonCode}`) : code;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => router.replace('/home')}
          style={styles.back}
        >
          <Ionicons name="arrow-back" size={22} color={Colors.primary} />
          <Text style={styles.backLabel}>{t('common.back')}</Text>
        </Pressable>

        <View style={styles.banner}>
          <Ionicons name="phone-portrait-outline" size={22} color={Colors.muted} />
          <Text style={styles.bannerText}>
            {t('myNotice.sourceRead')} · {t('myNotice.saved')}
          </Text>
        </View>

        <Text style={styles.docType}>{t(isForm ? 'documentType.form' : 'documentType.notice')}</Text>
        <Text style={styles.title}>{title}</Text>

        {notice.scam ? (
          <View style={styles.section}>
            <ScamBadge label={notice.scam.label} text={t(SCAM_LABEL_KEY[notice.scam.label])} />
            {notice.scam.label === 'safe' ? <Text style={styles.hint}>{t('scam.safeNote')}</Text> : null}
            {notice.scam.label === 'unsure' ? <Text style={styles.hint}>{t('scam.unsureNote')}</Text> : null}

            <Text style={styles.sectionTitle}>{t('scam.why')}</Text>
            {notice.scam.reasons.map((code) => (
              <View key={code} style={styles.reasonRow}>
                <Ionicons name="ellipse" size={10} color={Colors.muted} />
                <Text style={styles.body}>{reasonText(code)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.hint}>{t('scam.notChecked')}</Text>
        )}

        <View style={styles.card}>
          {rows.length === 0 ? (
            <Text style={styles.hint}>{t('confirm.none')}</Text>
          ) : (
            rows.map((row) => (
              <View key={row.label} style={styles.row}>
                <Text style={styles.rowLabel}>{row.label}</Text>
                <Text style={styles.rowValue}>{row.value}</Text>
              </View>
            ))
          )}
          {!isForm ? (
            editingDate ? (
              <View style={styles.dateEditor}>
                <Text style={styles.rowLabel}>{t('confirm.dueDate')}</Text>
                <TextInput
                  value={dueDateInput}
                  onChangeText={(text) => {
                    setDueDateInput(text);
                    setDateError(false);
                  }}
                  placeholder={t('confirm.dueDateHint')}
                  placeholderTextColor={Colors.muted}
                  keyboardType="numbers-and-punctuation"
                  accessibilityLabel={t('confirm.dueDate')}
                  style={[styles.dateInput, dateError && styles.dateInputError]}
                />
                {dateError ? <Text style={styles.errorText}>{t('confirm.dueDateInvalid')}</Text> : null}
                <View style={styles.dateActions}>
                  <View style={styles.dateActionItem}>
                    <PrimaryButton
                      label={t('settings.cancel')}
                      variant="secondary"
                      onPress={() => setEditingDate(false)}
                      disabled={savingDate}
                    />
                  </View>
                  <View style={styles.dateActionItem}>
                    <PrimaryButton
                      label={t('myNotice.saveDueDate')}
                      icon="checkmark-outline"
                      onPress={() => void saveDueDate()}
                      busy={savingDate}
                      disabled={savingDate}
                    />
                  </View>
                </View>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('myNotice.editDueDate')}
                onPress={startEditDueDate}
                style={styles.editDateButton}
              >
                <Ionicons name="create-outline" size={18} color={Colors.primary} />
                <Text style={styles.editDateLabel}>{t('myNotice.editDueDate')}</Text>
              </Pressable>
            )
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('online.title')}</Text>
          {notice.online ? (
            <>
              {notice.online.checked ? (
                <>
                  <View style={styles.reasonRow}>
                    <Ionicons name="calendar-outline" size={18} color={Colors.muted} />
                    <Text style={styles.body}>
                      {t('online.due')}: {t(DUE_STATUS_KEYS[notice.online.due_status] ?? 'online.due_unknown')}
                    </Text>
                  </View>
                  <View style={styles.reasonRow}>
                    <Ionicons name="time-outline" size={18} color={Colors.muted} />
                    <Text style={styles.body}>
                      {t('online.age')}: {t(AGE_KEYS[notice.online.age] ?? 'online.age_unknown')}
                    </Text>
                  </View>
                  <View style={styles.reasonRow}>
                    <Ionicons name="shield-outline" size={18} color={Colors.muted} />
                    <Text style={styles.body}>
                      {t('online.legitimacy')}:{' '}
                      {t(LEGITIMACY_KEYS[notice.online.legitimacy] ?? 'online.legit_unknown')}
                    </Text>
                  </View>
                  {notice.online.summary ? <Text style={styles.body}>{notice.online.summary}</Text> : null}
                  {notice.online.sources.length > 0 ? (
                    <>
                      <Text style={styles.hint}>{t('online.sources')}</Text>
                      {notice.online.sources.map((source) => (
                        <Text key={source.url} style={styles.hint}>
                          • {source.title}
                        </Text>
                      ))}
                    </>
                  ) : null}
                </>
              ) : (
                <Text style={styles.hint}>{t('online.failed')}</Text>
              )}
            </>
          ) : (
            <Text style={styles.hint}>{t('online.notChecked')}</Text>
          )}
        </View>

        {fields.urls.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('confirm.urls')}</Text>
            {fields.urls.map((url) => (
              <Text key={url} style={styles.body}>
                • {url}
              </Text>
            ))}
          </View>
        ) : null}

        {fields.required_documents.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('confirm.documents')}</Text>
            {fields.required_documents.map((document) => (
              <Text key={document} style={styles.body}>
                • {document}
              </Text>
            ))}
          </View>
        ) : null}

        {warnings.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('notice.whatToNotice')}</Text>
            {warnings.map((key) => (
              <View key={key} style={styles.reasonRow}>
                <Ionicons name="alert-circle-outline" size={18} color={Colors.muted} />
                <Text style={styles.body}>{t(key)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {isForm ? <FormGuideCard fields={fields} /> : <ExplanationCard fields={fields} />}

        <PrimaryButton
          label={t('guide.open')}
          icon="list-outline"
          onPress={() => router.push({ pathname: '/guide/[id]', params: { id: notice.id } })}
        />

        <PrimaryButton
          label={checking ? t('scam.checking') : t('scam.check')}
          icon="shield-checkmark-outline"
          variant="secondary"
          onPress={() => void recheck()}
        />

        <Text style={styles.hint}>{notice.fileName}</Text>

        <PrimaryButton
          label={t('myNotice.delete')}
          icon="trash-outline"
          variant="secondary"
          onPress={confirmDelete}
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
  banner: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'flex-start',
  },
  bannerText: {
    flex: 1,
    fontSize: Type.small,
    lineHeight: 22,
    color: Colors.muted,
  },
  docType: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: Colors.text,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  row: {
    gap: 2,
  },
  rowLabel: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  rowValue: {
    fontSize: Type.body,
    fontWeight: '600',
    color: Colors.text,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
  },
  reasonRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'flex-start',
  },
  body: {
    flex: 1,
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.text,
  },
  hint: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  dateEditor: {
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#E3E6EE',
  },
  dateInput: {
    minHeight: Type.touchTarget,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    fontSize: Type.body,
    color: Colors.text,
    backgroundColor: Colors.background,
  },
  dateInputError: {
    borderColor: '#D32F2F',
  },
  errorText: {
    fontSize: Type.small,
    color: '#D32F2F',
  },
  dateActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  dateActionItem: {
    flex: 1,
  },
  editDateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: Type.touchTarget,
    alignSelf: 'flex-start',
  },
  editDateLabel: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  disclaimer: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
    padding: Spacing.lg,
  },
});
