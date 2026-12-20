import { Ionicons } from '@expo/vector-icons';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { GENTLE_FADE_OUT, SMOOTH_LAYOUT, STAGGER_ENTER } from '@/constants/motion';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import type { TKey } from '@/i18n/translations';
import { ApiError } from '@/lib/api';
import {
  clearFormDraft,
  loadFormDraft,
  loadFormState,
  saveFormDraft,
  saveFormState,
} from '@/lib/forms/drafts';
import { createFormPdf, sharePdfFile, type GeneratedPdf } from '@/lib/forms/pdf';
import {
  createFamilyShare,
  fetchFamilyShareEdits,
  resolveFamilyShareEdit,
  type FamilyShareEdit,
  type FamilyShareLink,
} from '@/lib/forms/share';
import { structureAnswer, transcribeAnswer } from '@/lib/forms/stt';
import { templateFor } from '@/lib/forms/templates';
import { localized, type StateCode } from '@/lib/forms/types';
import {
  validateAnswer,
  type ValidationErrorCode,
  type ValidationResult,
} from '@/lib/forms/validate';
import { speakAloud, stopSpeaking } from '@/lib/read-aloud';
import { useSettings } from '@/lib/settings-context';

type Phase = 'fill' | 'review' | 'done';
type Busy = 'idle' | 'transcribing' | 'creatingPdf' | 'creatingLink';

const ERROR_KEYS: Record<ValidationErrorCode, TKey> = {
  required: 'formFlow.err.required',
  too_long: 'formFlow.err.too_long',
  digits: 'formFlow.err.digits',
  aadhaar: 'formFlow.err.aadhaar',
  mobile: 'formFlow.err.mobile',
  number: 'formFlow.err.number',
  range: 'formFlow.err.range',
  date: 'formFlow.err.date',
  invalid: 'formFlow.err.invalid',
};

function errorKeyOf(result: Extract<ValidationResult, { ok: false }>): TKey {
  return ERROR_KEYS[result.error];
}

export default function FormFillScreen() {
  const { t, language } = useSettings();
  const { code } = useLocalSearchParams<{ code: string }>();
  const template = templateFor(code);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  const [loaded, setLoaded] = useState(false);
  const [phase, setPhase] = useState<Phase>('fill');
  const [formState, setFormState] = useState<StateCode>('AP');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState<Busy>('idle');
  const [errorKey, setErrorKey] = useState<TKey | null>(null);
  const [pdf, setPdf] = useState<GeneratedPdf | null>(null);
  const [link, setLink] = useState<FamilyShareLink | null>(null);
  const [suggestedEdits, setSuggestedEdits] = useState<FamilyShareEdit[]>([]);
  const [checkingEdits, setCheckingEdits] = useState(false);

  useEffect(() => {
    let active = true;
    if (!template) return;
    Promise.all([loadFormDraft(template.code), loadFormState()]).then(([draft, savedState]) => {
      if (!active) return;
      setAnswers(draft);
      setFormState(savedState);
      setInput(draft[template.fields[0]?.id ?? ''] ?? '');
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [template]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (recorder.isRecording) void recorder.stop().catch(() => {});
    };
  }, [recorder]);

  useEffect(() => {
    if (!loaded || !template || phase !== 'fill') return;
    const field = template.fields[index];
    if (!field) return;
    speakAloud(localized(field.question, language), language);
    return () => stopSpeaking();
  }, [loaded, phase, index, language, template]);

  if (!template) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Text style={styles.body}>{t('formFlow.notFound')}</Text>
          <PrimaryButton label={t('common.back')} icon="arrow-back" onPress={() => router.replace('/forms')} />
        </View>
      </SafeAreaView>
    );
  }

  const field = template.fields[index];
  const recording = recorderState.isRecording;
  const total = template.fields.length;
  const stateLabel = formState === 'AP' ? t('formFlow.stateAP') : t('formFlow.stateTG');

  const chooseState = (next: StateCode) => {
    if (phase === 'done') return;
    setFormState(next);
    void saveFormState(next);
  };

  const persist = async (next: Record<string, string>) => {
    setAnswers(next);
    await saveFormDraft(template.code, next).catch(() => {});
  };

  const updateInput = (text: string) => {
    setInput(text);
    if (field) setAnswers((current) => ({ ...current, [field.id]: text }));
  };

  const validateAndNext = async (skip = false) => {
    if (!field) return;
    const raw = skip ? '' : input;
    const result = validateAnswer(field, raw);
    if (!result.ok) {
      setErrorKey(errorKeyOf(result));
      return;
    }
    const updated = { ...answers, [field.id]: result.value };
    setErrorKey(null);
    await persist(updated);
    if (index < total - 1) {
      const nextField = template.fields[index + 1];
      setIndex(index + 1);
      setInput(updated[nextField?.id ?? ''] ?? '');
    } else {
      setPhase('review');
    }
  };

  const startRecording = async () => {
    if (busy !== 'idle') return;
    stopSpeaking();
    setErrorKey(null);
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setErrorKey('formFlow.micDenied');
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      setErrorKey('formFlow.recordingFailed');
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    }
  };

  const stopRecording = async () => {
    if (busy !== 'idle') return;
    setBusy('transcribing');
    setErrorKey(null);
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) {
        setErrorKey('formFlow.sttFailed');
        return;
      }
      const text = await transcribeAnswer(uri, language);
      // The user may phrase the answer loosely; the AI trims it to the value for this box.
      // A failure here is not fatal: the raw transcript stays in the box for the user to check.
      let value = text;
      try {
        const structured = await structureAnswer(text, field, language);
        if (structured.length > 0) value = structured;
      } catch {
        // Keep the raw transcript.
      }
      updateInput(value);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'not_configured') {
        setErrorKey('formFlow.sttNotConfigured');
      } else {
        setErrorKey('formFlow.sttFailed');
      }
    } finally {
      setBusy('idle');
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    }
  };

  const readQuestionAgain = () => {
    if (!field) return;
    stopSpeaking();
    speakAloud(localized(field.question, language), language);
  };

  const changeAnswer = (position: number) => {
    setIndex(position);
    setInput(answers[template.fields[position]?.id ?? ''] ?? '');
    setErrorKey(null);
    setPhase('fill');
  };

  const createPdf = async () => {
    if (busy !== 'idle') return;
    const cleaned: Record<string, string> = {};
    for (let position = 0; position < template.fields.length; position += 1) {
      const item = template.fields[position];
      if (!item) continue;
      const result = validateAnswer(item, answers[item.id] ?? '');
      if (!result.ok) {
        changeAnswer(position);
        setErrorKey(errorKeyOf(result));
        return;
      }
      cleaned[item.id] = result.value;
    }
    setBusy('creatingPdf');
    setErrorKey(null);
    try {
      await persist(cleaned);
      const generated = await createFormPdf(template, cleaned, language, formState);
      setPdf(generated);
      setPhase('done');
    } catch {
      setErrorKey('formFlow.generateFailed');
    } finally {
      setBusy('idle');
    }
  };

  const sharePdf = async () => {
    if (!pdf) return;
    try {
      const available = await sharePdfFile(pdf.uri, t('formFlow.pdfLabel'));
      if (!available) setErrorKey('formFlow.noSharing');
    } catch {
      setErrorKey('formFlow.noSharing');
    }
  };

  const createLink = async () => {
    if (!pdf || busy !== 'idle') return;
    setBusy('creatingLink');
    setErrorKey(null);
    try {
      const fields = [
        { label: t('formFlow.stateLabel'), value: stateLabel },
        ...template.fields.map((item) => ({
          label: localized(item.label, language),
          value: (answers[item.id] ?? '').trim() || '—',
        })),
      ];
      const explanation = [
        localized(template.explanation, language),
        t('formFlow.prepareOnly'),
      ];
      const created = await createFamilyShare({
        form_code: template.code,
        title: localized(template.title, language),
        language,
        fields,
        explanation,
        pdfBase64: pdf.base64,
      });
      setLink(created);
    } catch {
      setErrorKey('formFlow.linkFailed');
    } finally {
      setBusy('idle');
    }
  };

  const confirmShare = () => {
    if (busy !== 'idle') return;
    Alert.alert(t('formFlow.shareTitle'), t('formFlow.shareBody'), [
      { text: t('settings.cancel'), style: 'cancel' },
      { text: t('formFlow.shareConfirm'), onPress: () => void createLink() },
    ]);
  };

  const shareFamilyLink = async () => {
    if (!link) return;
    try {
      await Share.share({
        message: `${t('formFlow.shareMessageIntro')} ${link.url}`,
      });
    } catch {
      // The link stays visible on screen if the share sheet is closed.
    }
  };

  const checkFamilyEdits = async () => {
    if (!link || checkingEdits) return;
    setCheckingEdits(true);
    setErrorKey(null);
    try {
      const edits = await fetchFamilyShareEdits(link.id);
      const pending = edits.filter((item) => item.status === 'pending');
      setSuggestedEdits(pending);
      if (pending.length === 0) Alert.alert(t('formFlow.noFamilyEdits'));
    } catch {
      setErrorKey('formFlow.linkFailed');
    } finally {
      setCheckingEdits(false);
    }
  };

  const decideFamilyEdit = async (edit: FamilyShareEdit, status: 'accepted' | 'dismissed') => {
    if (!link || checkingEdits) return;
    setCheckingEdits(true);
    setErrorKey(null);
    try {
      await resolveFamilyShareEdit(link.id, edit.id, status);
      setSuggestedEdits((list) => list.filter((item) => item.id !== edit.id));
      if (status === 'accepted') {
        const nextAnswers: Record<string, string> = { ...answers };
        for (const field of template.fields) {
          const label = localized(field.label, language);
          const match = edit.fields.find((item) => item.label === label);
          if (match) nextAnswers[field.id] = match.value === '—' ? '' : match.value;
        }
        setAnswers(nextAnswers);
        void saveFormDraft(template.code, nextAnswers).catch(() => {});
        Alert.alert(t('formFlow.editApplied'));
      }
    } catch {
      setErrorKey('formFlow.linkFailed');
    } finally {
      setCheckingEdits(false);
    }
  };

  const confirmStartOver = () => {
    Alert.alert(t('formFlow.startOverTitle'), t('formFlow.startOverBody'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('formFlow.startOver'),
        style: 'destructive',
        onPress: () => {
          void clearFormDraft(template.code).catch(() => {});
          stopSpeaking();
          setAnswers({});
          setInput('');
          setIndex(0);
          setPhase('fill');
          setPdf(null);
          setLink(null);
          setSuggestedEdits([]);
          setErrorKey(null);
        },
      },
    ]);
  };

  const backButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      onPress={() => {
        stopSpeaking();
        if (recording) void recorder.stop().catch(() => {});
        router.replace('/forms');
      }}
      style={styles.back}
    >
      <Ionicons name="arrow-back" size={22} color={Colors.primary} />
      <Text style={styles.backLabel}>{t('common.back')}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {backButton}

        {phase !== 'done' ? (
          <View style={styles.stateBlock}>
            <Text style={styles.fieldLabel}>{t('formFlow.state')}</Text>
            <View style={styles.stateRow}>
              {(['AP', 'TG'] as const).map((code) => {
                const selected = formState === code;
                const label = code === 'AP' ? t('formFlow.stateAP') : t('formFlow.stateTG');
                return (
                  <Pressable
                    key={code}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={label}
                    onPress={() => chooseState(code)}
                    style={[styles.stateButton, selected && styles.stateSelected]}
                  >
                    <Text style={[styles.stateText, selected && styles.stateTextSelected]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {phase === 'fill' && field ? (
          <>
            <Text style={styles.formTitle}>{localized(template.title, language)}</Text>
            <Text style={styles.progress}>
              {t('formFlow.question')} {index + 1} / {total}
            </Text>

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>{localized(field.label, language)}</Text>
              <Text style={styles.question}>{localized(field.question, language)}</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('formFlow.readQuestion')}
              onPress={readQuestionAgain}
              style={({ pressed }) => [styles.secondaryInline, pressed && styles.pressed]}
            >
              <Ionicons name="volume-high-outline" size={22} color={Colors.primary} />
              <Text style={styles.inlineLabel}>{t('formFlow.readQuestion')}</Text>
            </Pressable>

            {recording ? (
              <Text style={styles.listening}>{t('formFlow.listening')}</Text>
            ) : busy === 'transcribing' ? (
              <Text style={styles.listening}>{t('formFlow.checking')}</Text>
            ) : null}

            <PrimaryButton
              label={
                recording
                  ? t('formFlow.stopListening')
                  : busy === 'transcribing'
                    ? t('formFlow.checking')
                    : t('formFlow.speakAnswer')
              }
              icon={recording ? 'stop-circle-outline' : 'mic-outline'}
              onPress={() => {
                if (recording) void stopRecording();
                else void startRecording();
              }}
              disabled={busy !== 'idle' && busy !== 'transcribing'}
              busy={busy === 'transcribing'}
            />

            <View style={styles.field}>
              <Text style={styles.inputLabel}>{t('formFlow.answerLabel')}</Text>
              <TextInput
                value={input}
                onChangeText={updateInput}
                placeholder={t('formFlow.answerPlaceholder')}
                placeholderTextColor={Colors.muted}
                accessibilityLabel={t('formFlow.answerLabel')}
                multiline={field.kind === 'multiline' || field.kind === 'text'}
                keyboardType={field.kind === 'digits' || field.kind === 'number' ? 'numeric' : 'default'}
                autoCapitalize={field.uppercase ? 'characters' : 'sentences'}
                autoCorrect={false}
                style={[styles.input, field.kind === 'multiline' && styles.inputMultiline]}
              />
            </View>

            {errorKey ? (
              <Animated.View
                entering={STAGGER_ENTER(0)}
                exiting={GENTLE_FADE_OUT}
                layout={SMOOTH_LAYOUT}
              >
                <Text style={styles.error}>{t(errorKey)}</Text>
              </Animated.View>
            ) : null}

            <PrimaryButton
              label={index === total - 1 ? t('formFlow.finish') : t('formFlow.next')}
              icon="arrow-forward"
              onPress={() => void validateAndNext(false)}
              disabled={recording || busy !== 'idle'}
            />
            {!field.required ? (
              <PrimaryButton
                label={t('formFlow.skip')}
                icon="play-skip-forward-outline"
                variant="secondary"
                onPress={() => void validateAndNext(true)}
                disabled={recording || busy !== 'idle'}
              />
            ) : null}
          </>
        ) : null}

        {phase === 'review' ? (
          <>
            <Text style={styles.formTitle}>{t('formFlow.previewTitle')}</Text>
            <Text style={styles.body}>{t('formFlow.previewHint')}</Text>
            <Text style={styles.note}>{t('formFlow.officialLayout')}</Text>
            <View style={styles.card}>
              {template.fields.map((item, position) => (
                <View key={item.id} style={styles.reviewRow}>
                  <View style={styles.reviewText}>
                    <Text style={styles.reviewLabel}>{localized(item.label, language)}</Text>
                    <Text style={styles.reviewValue}>
                      {(answers[item.id] ?? '').trim() || t('formFlow.empty')}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('formFlow.change')}: ${localized(item.label, language)}`}
                    onPress={() => changeAnswer(position)}
                    style={({ pressed }) => [styles.changeButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.inlineLabel}>{t('formFlow.change')}</Text>
                  </Pressable>
                </View>
              ))}
            </View>

            {errorKey ? (
              <Animated.View
                entering={STAGGER_ENTER(0)}
                exiting={GENTLE_FADE_OUT}
                layout={SMOOTH_LAYOUT}
              >
                <Text style={styles.error}>{t(errorKey)}</Text>
              </Animated.View>
            ) : null}

            <PrimaryButton
              label={busy === 'creatingPdf' ? t('formFlow.creatingPdf') : t('formFlow.exportPdf')}
              icon="document-text-outline"
              onPress={() => void createPdf()}
              busy={busy === 'creatingPdf'}
              disabled={busy !== 'idle'}
            />
            <PrimaryButton
              label={t('formFlow.startOver')}
              icon="refresh-outline"
              variant="secondary"
              onPress={confirmStartOver}
              disabled={busy !== 'idle'}
            />
            <Text style={styles.note}>{t('formFlow.prepareOnly')}</Text>
          </>
        ) : null}

        {phase === 'done' && pdf ? (
          <>
            <Text style={styles.formTitle}>{localized(template.title, language)}</Text>
            <View style={styles.card}>
              <View style={styles.readyRow}>
                <Ionicons name="checkmark-circle" size={30} color={Colors.primary} />
                <Text style={styles.readyText}>{t('formFlow.pdfReady')}</Text>
              </View>
              <Text style={styles.body}>{t('formFlow.prepareOnly')}</Text>
              <Text style={styles.note}>
                {t('formFlow.stateLabel')}: {stateLabel} · {t('formFlow.officialLayout')}
              </Text>
            </View>

            {errorKey ? (
              <Animated.View
                entering={STAGGER_ENTER(0)}
                exiting={GENTLE_FADE_OUT}
                layout={SMOOTH_LAYOUT}
              >
                <Text style={styles.error}>{t(errorKey)}</Text>
              </Animated.View>
            ) : null}

            <PrimaryButton
              label={t('formFlow.sharePdf')}
              icon="share-social-outline"
              onPress={() => void sharePdf()}
              disabled={busy !== 'idle'}
            />
            <PrimaryButton
              label={busy === 'creatingLink' ? t('formFlow.creatingLink') : t('formFlow.shareFamily')}
              icon="link-outline"
              variant="secondary"
              onPress={confirmShare}
              busy={busy === 'creatingLink'}
              disabled={busy !== 'idle' || link !== null}
            />

            {link ? (
              <View style={styles.card}>
                <Text style={styles.fieldLabel}>{t('formFlow.linkTitle')}</Text>
                <Text selectable style={styles.linkText}>
                  {link.url}
                </Text>
                <Text style={styles.note}>{t('formFlow.linkHelp')}</Text>
                <PrimaryButton
                  label={t('formFlow.shareLink')}
                  icon="share-outline"
                  variant="secondary"
                  onPress={() => void shareFamilyLink()}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('formFlow.openLink')}
                  onPress={() => void Linking.openURL(link.url).catch(() => {})}
                  style={({ pressed }) => [styles.secondaryInline, pressed && styles.pressed]}
                >
                  <Ionicons name="open-outline" size={22} color={Colors.primary} />
                  <Text style={styles.inlineLabel}>{t('formFlow.openLink')}</Text>
                </Pressable>
                <PrimaryButton
                  label={t('formFlow.checkFamilyEdits')}
                  icon="create-outline"
                  variant="secondary"
                  busy={checkingEdits}
                  disabled={checkingEdits}
                  onPress={() => void checkFamilyEdits()}
                />
                {suggestedEdits.map((edit) => (
                  <View key={edit.id} style={styles.editSuggestion}>
                    <Text style={styles.fieldLabel}>
                      {edit.editor_name || t('formFlow.familyEditorFallback')}
                    </Text>
                    {edit.note ? <Text style={styles.note}>{edit.note}</Text> : null}
                    {edit.fields.map((field) => (
                      <Text key={field.label} style={styles.note}>
                        {field.label}: {field.value || '—'}
                      </Text>
                    ))}
                    <PrimaryButton
                      label={t('formFlow.applyFamilyEdit')}
                      icon="checkmark-outline"
                      disabled={checkingEdits}
                      onPress={() => void decideFamilyEdit(edit, 'accepted')}
                    />
                    <PrimaryButton
                      label={t('formFlow.dismissFamilyEdit')}
                      icon="close-outline"
                      variant="secondary"
                      disabled={checkingEdits}
                      onPress={() => void decideFamilyEdit(edit, 'dismissed')}
                    />
                  </View>
                ))}
              </View>
            ) : null}

            <PrimaryButton
              label={t('formFlow.startOver')}
              icon="refresh-outline"
              variant="secondary"
              onPress={confirmStartOver}
              disabled={busy !== 'idle'}
            />
            <PrimaryButton
              label={t('formFlow.goHome')}
              icon="home-outline"
              variant="secondary"
              onPress={() => router.replace('/home')}
            />
          </>
        ) : null}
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
  formTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: Colors.text,
  },
  progress: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  stateBlock: {
    gap: Spacing.sm,
  },
  stateRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  stateButton: {
    flex: 1,
    minHeight: Type.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#C9CFDA',
    backgroundColor: Colors.card,
    paddingHorizontal: Spacing.sm,
  },
  stateSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  stateText: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  stateTextSelected: {
    color: Colors.background,
  },
  fieldLabel: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.muted,
  },
  question: {
    fontSize: 22,
    lineHeight: 32,
    fontWeight: '600',
    color: Colors.text,
  },
  body: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.muted,
  },
  note: {
    fontSize: Type.small,
    lineHeight: 22,
    color: Colors.muted,
  },
  listening: {
    fontSize: Type.body,
    fontWeight: '600',
    color: Colors.primary,
  },
  field: {
    gap: Spacing.sm,
  },
  inputLabel: {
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
    paddingVertical: Spacing.md,
    fontSize: Type.body,
    color: Colors.text,
    backgroundColor: Colors.background,
  },
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  error: {
    fontSize: Type.small,
    lineHeight: 22,
    color: '#D32F2F',
    fontWeight: '600',
  },
  secondaryInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: Type.touchTarget,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
  },
  inlineLabel: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.primary,
  },
  pressed: {
    opacity: 0.85,
  },
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#D9DEE8',
  },
  reviewText: {
    flex: 1,
    gap: 2,
  },
  reviewLabel: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  reviewValue: {
    fontSize: Type.body,
    fontWeight: '600',
    color: Colors.text,
  },
  changeButton: {
    paddingHorizontal: Spacing.md,
    minHeight: Type.touchTarget,
    justifyContent: 'center',
    borderRadius: Radius.md,
    backgroundColor: Colors.background,
  },
  readyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  readyText: {
    flex: 1,
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.text,
  },
  linkText: {
    fontSize: Type.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  editSuggestion: {
    gap: Spacing.sm,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#E3E6EE',
  },
  disclaimer: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
    padding: Spacing.lg,
  },
});
