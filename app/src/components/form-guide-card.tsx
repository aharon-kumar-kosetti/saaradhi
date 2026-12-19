import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AnimatedAccordion } from '@/components/motion';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import { formFieldHint } from '@/lib/form-hints';
import { speakAloud, stopSpeaking } from '@/lib/read-aloud';
import { useSettings } from '@/lib/settings-context';
import type { ExtractionFields } from '@/types/extraction';

interface Props {
  fields: ExtractionFields;
}

/**
 * Shows what to write in each box of a scanned form, in the app language, with read-aloud.
 * The hints come from the form itself; no fee, date or rule is invented here.
 */
export function FormGuideCard({ fields }: Props) {
  const { t, language } = useSettings();
  const [speaking, setSpeaking] = useState(false);
  const formFields = fields.form_fields ?? [];

  useEffect(() => {
    return () => {
      stopSpeaking();
      setSpeaking(false);
    };
  }, []);

  const readAloud = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const fallback = t('form.defaultHint');
    const parts = [
      t('form.readIntro'),
      ...formFields.map((field) =>
        `${field.label}. ${formFieldHint(field, language, fallback)}`.trim(),
      ),
      fields.required_documents.length > 0
        ? `${t('confirm.documents')}. ${fields.required_documents.join('. ')}`
        : '',
    ].filter(Boolean);

    speakAloud(parts.join('. '), language, {
      onDone: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
    setSpeaking(true);
  };

  return (
    <AnimatedAccordion
      title={t('form.fillTitle')}
      subtitle={t('form.fillIntro')}
      icon="document-text-outline"
      defaultExpanded
    >

      {formFields.length === 0 ? (
        <Text style={styles.muted}>{t('form.noFields')}</Text>
      ) : (
        <View style={styles.card}>
          {formFields.map((field, index) => (
            <View key={`${field.label}-${index}`} style={styles.row}>
              <Text style={styles.label}>{field.label}</Text>
              <Text style={styles.hint}>{formFieldHint(field, language, t('form.defaultHint'))}</Text>
            </View>
          ))}
        </View>
      )}

      {formFields.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={speaking ? t('explain.stopReading') : t('explain.readAloud')}
          onPress={readAloud}
          style={({ pressed }) => [styles.readButton, pressed && styles.pressed]}
        >
          <Ionicons
            name={speaking ? 'stop-circle-outline' : 'volume-high-outline'}
            size={22}
            color={Colors.primary}
          />
          <Text style={styles.readLabel}>{speaking ? t('explain.stopReading') : t('explain.readAloud')}</Text>
        </Pressable>
      ) : null}
    </AnimatedAccordion>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.sm,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
  },
  muted: {
    fontSize: Type.small,
    lineHeight: 22,
    color: Colors.muted,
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
  label: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.text,
  },
  hint: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.muted,
  },
  readButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: Type.touchTarget + 8,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
  },
  readLabel: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.primary,
  },
  pressed: {
    opacity: 0.85,
  },
});
