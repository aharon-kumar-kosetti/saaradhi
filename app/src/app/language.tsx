import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedPressable } from '@/components/motion';
import { CHECKMARK_ENTER, STAGGER_ENTER } from '@/constants/motion';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import { useEntryRoute } from '@/lib/auth-context';
import { useSettings } from '@/lib/settings-context';
import { CURRENT_CONSENT_VERSION } from '@/lib/storage';
import type { Language } from '@/types/notice';

const OPTIONS: { code: Language; native: string; english: string }[] = [
  { code: 'te', native: 'తెలుగు', english: 'Telugu' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi' },
  { code: 'en', native: 'English', english: 'English' },
];

export default function LanguageScreen() {
  const { language, setLanguage, settings, t } = useSettings();
  const entryRoute = useEntryRoute();
  const { next } = useLocalSearchParams<{ next?: string }>();

  const choose = async (code: Language) => {
    await setLanguage(code);
    // Changing from Settings: return there. First run: no history exists, so route onward.
    if (next === 'back') {
      router.back();
      return;
    }
    if (!settings.onboardingDone) {
      router.replace('/onboarding');
      return;
    }
    router.replace(settings.consentVersion >= CURRENT_CONSENT_VERSION ? entryRoute : '/consent');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.title}>{t('language.title')}</Text>
          <Text style={styles.subtitle}>{t('language.subtitle')}</Text>
        </View>

        <View style={styles.options}>
          {OPTIONS.map((option, index) => {
            const selected = option.code === language;
            return (
              <Animated.View key={option.code} entering={STAGGER_ENTER(index)}>
                <AnimatedPressable
                  accessibilityRole="button"
                  accessibilityLabel={`${option.native}, ${option.english}`}
                  accessibilityState={{ selected }}
                  scaleTo={0.98}
                  onPress={() => void choose(option.code)}
                  style={[styles.option, selected && styles.optionSelected]}
                >
                  <View style={styles.optionText}>
                    <Text style={styles.optionNative}>{option.native}</Text>
                    <Text style={styles.optionEnglish}>{option.english}</Text>
                  </View>
                  {selected ? (
                    <Animated.View entering={CHECKMARK_ENTER}>
                      <Ionicons name="checkmark-circle" size={26} color={Colors.primary} />
                    </Animated.View>
                  ) : null}
                </AnimatedPressable>
              </Animated.View>
            );
          })}
        </View>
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
    gap: Spacing.xxl,
    flexGrow: 1,
    justifyContent: 'center',
  },
  heading: {
    gap: Spacing.sm,
  },
  title: {
    fontSize: Type.heading,
    fontWeight: '700',
    color: Colors.text,
  },
  subtitle: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.muted,
  },
  options: {
    gap: Spacing.md,
  },
  option: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionSelected: {
    borderColor: Colors.primary,
  },
  pressed: {
    opacity: 0.85,
  },
  optionText: {
    gap: 2,
  },
  optionNative: {
    fontSize: 26,
    fontWeight: '700',
    color: Colors.text,
  },
  optionEnglish: {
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
