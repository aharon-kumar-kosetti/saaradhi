import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { SaveSuccessAnimation } from '@/components/save-success-animation';
import { GENTLE_FADE_IN, GENTLE_FADE_OUT, SMOOTH_LAYOUT } from '@/constants/motion';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import type { TKey } from '@/i18n/translations';
import { defaultChecklist } from '@/lib/checklist';
import { parseDateInput, toDateInput } from '@/lib/date-input';
import { formFieldHint, setFormFieldHint } from '@/lib/form-hints';
import { formatDate } from '@/lib/format';
import { newNoticeId, saveLocalNotice } from '@/lib/local-notices';
import { checkOnline, toStoredOnline } from '@/lib/online';
import { takePendingExtraction } from '@/lib/pending-extraction';
import { autoScheduleReminders, cancelReminders, upcomingReminderOffsets } from '@/lib/reminders';
import { checkScam, toStoredScam } from '@/lib/scam';
import { useSettings } from '@/lib/settings-context';
import type { ExtractionFields, FormField } from '@/types/extraction';
import type { NoticeCategory } from '@/types/notice';

const CATEGORIES: NoticeCategory[] = [
  'financial_utility',
  'health_insurance',
  'community_service',
  'scam_fraud',
  'other',
];

const WARNING_KEYS: Record<string, TKey> = {
  suspicious_link: 'warning.suspicious_link',
  urgent_language: 'warning.urgent_language',
  nothing_found: 'warning.nothing_found',
  amount_missing: 'warning.amount_missing',
};

/** The user's own check on what we read. Only what they confirm here gets saved. */
export default function ConfirmScreen() {
  const { t, language } = useSettings();
  // Taken once: leaving this screen discards the extraction rather than resurrecting it.
  const [pending] = useState(() => takePendingExtraction());

  const documentType = pending?.result.fields.document_type === 'form' ? 'form' : 'notice';
  const isForm = documentType === 'form';
  const [department, setDepartment] = useState(pending?.result.fields.department ?? '');
  const [category, setCategory] = useState<NoticeCategory | null>(pending?.result.fields.category ?? null);
  const [amount, setAmount] = useState(
    pending?.result.fields.amount != null ? String(pending.result.fields.amount) : '',
  );
  const [dueDate, setDueDate] = useState(toDateInput(pending?.result.fields.due_date ?? null));
  const [reference, setReference] = useState(pending?.result.fields.reference_number ?? '');
  const [dateError, setDateError] = useState(false);
  const [formFields, setFormFields] = useState<FormField[]>(() =>
    (pending?.result.fields.form_fields ?? []).map((field) => ({ ...field })),
  );
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [animationDone, setAnimationDone] = useState(false);

  const handleAnimationDone = useCallback(() => setAnimationDone(true), []);

  // Leave only when both the save and the animation have finished.
  useEffect(() => {
    if (animationDone && savedId) {
      router.replace({ pathname: '/my-notice/[id]', params: { id: savedId } });
    }
  }, [animationDone, savedId]);

  if (!pending) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.emptyContent}>
          <Text style={styles.body}>{t('confirm.nothing')}</Text>
          <PrimaryButton label={t('common.back')} icon="arrow-back" onPress={() => router.replace('/home')} />
        </View>
      </SafeAreaView>
    );
  }

  const { result, fileName } = pending;
  const updateFormField = (index: number, patch: Partial<FormField>) => {
    setFormFields((list) =>
      list.map((field, position) => (position === index ? { ...field, ...patch } : field)),
    );
  };
  const removeFormField = (index: number) => {
    setFormFields((list) => list.filter((_, position) => position !== index));
  };
  const addFormField = () => {
    setFormFields((list) => [...list, { label: '', hint: '', hint_te: '', hint_hi: '' }]);
  };
  const previewDate = dueDate.trim() ? parseDateInput(dueDate) : null;
  const previewOffsets = previewDate ? upcomingReminderOffsets(previewDate) : [];
  const warnings = Array.from(new Set(result.warnings))
    .map((code) => WARNING_KEYS[code])
    .filter((key): key is TKey => Boolean(key));

  const save = async () => {
    if (saving) return;
    const parsedDate = dueDate.trim() ? parseDateInput(dueDate) : null;
    if (dueDate.trim() && !parsedDate) {
      setDateError(true);
      return;
    }
    setDateError(false);

    const digits = amount.replace(/[^0-9.]/g, '');
    const parsedAmount = digits ? Number(digits) : null;
    const finalAmount = parsedAmount !== null && Number.isFinite(parsedAmount) ? parsedAmount : null;
    const id = newNoticeId();

    // Keep the fields the API returned (notice_type, language, urls) and overlay the edits.
    const cleanedFormFields = isForm
      ? formFields
          .map((field) => ({
            label: field.label.trim(),
            hint: field.hint.trim(),
            hint_te: (field.hint_te ?? '').trim(),
            hint_hi: (field.hint_hi ?? '').trim(),
          }))
          .filter((field) => field.label.length > 0)
      : [];

    const confirmed: ExtractionFields = {
      ...result.fields,
      document_type: documentType,
      form_fields: cleanedFormFields,
      department: department.trim() || null,
      category,
      amount: finalAmount,
      due_date: parsedDate,
      reference_number: reference.trim() || null,
    };

    // Deadline reminders are scheduled automatically from the due date the user just confirmed.
    const schedule = parsedDate
      ? await autoScheduleReminders({
          noticeId: id,
          dueDate: parsedDate,
          previousIds: [],
          content: (days, dueDate) => ({
            title: t('reminder.title'),
            body:
              days === 0
                ? `${t('reminder.today')} ${formatDate(dueDate)}`
                : `${t('reminder.soon')} ${days} ${t('guide.daysBefore')} — ${formatDate(dueDate)}`,
          }),
        })
      : { offsets: [], ids: [] };
    if (parsedDate && schedule === null) {
      Alert.alert(t('confirm.remindersSkipped'));
    }

    setAnimationDone(false);
    setSaving(true);
    // A failed check is not a reason to lose the notice: it is saved as "not checked".
    const [verdict, online] = await Promise.all([
      checkScam({ fields: confirmed, warnings: result.warnings }),
      checkOnline(confirmed, language),
    ]);

    try {
      await saveLocalNotice({
        id,
        createdAt: new Date().toISOString(),
        fileName,
        source: result.source,
        confidence: result.confidence,
        warnings: result.warnings,
        scam: verdict ? toStoredScam(verdict) : null,
        online: online ? toStoredOnline(online) : null,
        fields: confirmed,
        checklist: defaultChecklist(confirmed.required_documents),
        reminderIds: schedule?.ids ?? [],
        reminderOffsets: schedule?.offsets ?? [],
      });
      setSaving(false);
      setSavedId(id);
    } catch {
      // Never leave reminders behind for a notice that failed to save.
      if (schedule?.ids.length) await cancelReminders(schedule.ids);
      setSaving(false);
      Alert.alert(t('confirm.saveFailed'));
    }
  };

  // The animation covers the save wait and the move to the saved notice.
  if (saving || savedId) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.emptyContent}>
          <SaveSuccessAnimation onDone={handleAnimationDone} />
          <Text style={styles.title}>{savedId ? t('myNotice.saved') : t('confirm.saving')}</Text>
        </View>
        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => router.replace('/home')}
          style={styles.back}
        >
          <Ionicons name="arrow-back" size={22} color={Colors.primary} />
          <Text style={styles.backLabel}>{t('common.back')}</Text>
        </Pressable>

        <Text style={styles.title}>{t(isForm ? 'form.confirmTitle' : 'confirm.title')}</Text>
        <Text style={styles.body}>{t(isForm ? 'form.confirmBody' : 'confirm.body')}</Text>

        {result.missing.length > 0 ? (
          <Text style={styles.hint}>{t('confirm.unreadNote')}</Text>
        ) : null}

        <Field label={t('confirm.department')} value={department} onChangeText={setDepartment} />

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>{t('confirm.category')}</Text>
          <View style={styles.chips}>
            {CATEGORIES.map((option) => {
              const selected = category === option;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t(`category.${option}`)}
                  onPress={() => setCategory(option)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {t(`category.${option}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {isForm ? (
          <Animated.View layout={SMOOTH_LAYOUT} style={styles.field}>
            <Text style={styles.fieldLabel}>{t('form.fillTitle')}</Text>
            <Text style={styles.hint}>{t('form.fillIntro')}</Text>
            {formFields.map((field, index) => (
              <Animated.View
                key={index}
                entering={GENTLE_FADE_IN}
                exiting={GENTLE_FADE_OUT}
                layout={SMOOTH_LAYOUT}
                style={styles.formBox}
              >
                <Text style={styles.fieldLabel}>
                  {t('form.fieldLabel')} {index + 1}
                </Text>
                <TextInput
                  value={field.label}
                  onChangeText={(text) => updateFormField(index, { label: text })}
                  accessibilityLabel={`${t('form.fieldLabel')} ${index + 1}`}
                  placeholderTextColor={Colors.muted}
                  style={styles.input}
                />
                <Text style={styles.fieldLabel}>{t('form.fieldHint')}</Text>
                <TextInput
                  value={formFieldHint(field, language, t('form.defaultHint'))}
                  onChangeText={(text) =>
                    updateFormField(index, setFormFieldHint(formFields[index] ?? field, language, text))
                  }
                  accessibilityLabel={`${t('form.fieldHint')} ${index + 1}`}
                  placeholderTextColor={Colors.muted}
                  style={styles.input}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t('form.removeField')} ${index + 1}`}
                  onPress={() => removeFormField(index)}
                  style={styles.removeRow}
                >
                  <Ionicons name="close-circle-outline" size={22} color={Colors.muted} />
                  <Text style={styles.removeLabel}>{t('form.removeField')}</Text>
                </Pressable>
              </Animated.View>
            ))}
            {formFields.length === 0 ? <Text style={styles.hint}>{t('form.noFields')}</Text> : null}
            <PrimaryButton
              label={t('form.addField')}
              icon="add"
              variant="secondary"
              onPress={addFormField}
            />
          </Animated.View>
        ) : null}

        {!isForm ? (
          <Field
            label={t('confirm.amount')}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />
        ) : null}

        {!isForm ? (
          <>
            <View style={styles.field}>
              <Field
                label={t('confirm.dueDate')}
                value={dueDate}
                onChangeText={(text) => {
                  setDueDate(text);
                  setDateError(false);
                }}
                keyboardType="numbers-and-punctuation"
                placeholder={t('confirm.dueDateHint')}
                error={dateError ? t('confirm.dueDateInvalid') : null}
              />
              {!dateError && !dueDate.trim() ? (
                <Text style={styles.hint}>{t('confirm.dueDateHint')}</Text>
              ) : null}
              {!dateError && previewDate ? (
                <Text style={styles.hint}>
                  {previewOffsets.length > 0
                    ? `${t('confirm.remindersPreview')} ${previewOffsets
                        .map((days) => (days === 0 ? t('guide.onDueDay') : `${days} ${t('guide.daysBefore')}`))
                        .join(', ')}`
                    : t('confirm.remindersPast')}
                </Text>
              ) : null}
            </View>

            <Field
              label={t('confirm.reference')}
              value={reference}
              onChangeText={setReference}
              autoCapitalize="characters"
            />
          </>
        ) : null}

        <ReadOnlyList title={t('confirm.urls')} items={result.fields.urls} emptyText={t('confirm.none')} />
        <ReadOnlyList
          title={t('confirm.documents')}
          items={result.fields.required_documents}
          emptyText={t('confirm.none')}
        />

        {warnings.length > 0 ? (
          <View style={styles.banner}>
            <Ionicons name="warning-outline" size={22} color={Colors.muted} />
            <View style={styles.warningList}>
              {warnings.map((key) => (
                <Text key={key} style={styles.bannerText}>
                  {t(key)}
                </Text>
              ))}
            </View>
          </View>
        ) : null}

        <PrimaryButton
          label={saving ? t('confirm.saving') : t('confirm.save')}
          icon="checkmark-circle-outline"
          onPress={() => void save()}
        />
      </ScrollView>

      <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
    </SafeAreaView>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  placeholder?: string;
  error?: string | null;
}

function Field({ label, value, onChangeText, keyboardType, autoCapitalize, placeholder, error }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        placeholder={placeholder}
        placeholderTextColor={Colors.muted}
        accessibilityLabel={label}
        style={[styles.input, error ? styles.inputError : null]}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

function ReadOnlyList({ title, items, emptyText }: { title: string; items: string[]; emptyText: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{title}</Text>
      <View style={styles.box}>
        {items.length === 0 ? (
          <Text style={styles.hint}>{emptyText}</Text>
        ) : (
          items.map((item) => (
            <Text key={item} style={styles.body}>
              • {item}
            </Text>
          ))
        )}
      </View>
    </View>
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
  emptyContent: {
    flex: 1,
    padding: Spacing.xl,
    justifyContent: 'center',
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
  body: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.text,
  },
  hint: {
    fontSize: Type.small,
    color: Colors.muted,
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
  warningList: {
    flex: 1,
    gap: 4,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.text,
  },
  input: {
    minHeight: Type.primaryButtonHeight,
    borderWidth: 1,
    borderColor: '#C9CFDA',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    fontSize: Type.body,
    color: Colors.text,
    backgroundColor: Colors.background,
  },
  inputError: {
    borderColor: '#D32F2F',
  },
  errorText: {
    fontSize: Type.small,
    color: '#D32F2F',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    minHeight: Type.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#C9CFDA',
    backgroundColor: Colors.background,
  },
  chipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.text,
  },
  chipTextSelected: {
    color: Colors.background,
  },
  box: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 4,
  },
  formBox: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  removeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    minHeight: Type.touchTarget,
  },
  removeLabel: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.muted,
  },
  disclaimer: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
    padding: Spacing.lg,
  },
});
