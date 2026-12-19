import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomNavBar } from '@/components/bottom-nav-bar';
import { AnimatedPressable } from '@/components/motion';
import { STAGGER_ENTER } from '@/constants/motion';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import { FORM_LIST } from '@/lib/forms/templates';
import { localized, type FormCode } from '@/lib/forms/types';
import { useSettings } from '@/lib/settings-context';

const ICONS: Record<FormCode, keyof typeof Ionicons.glyphMap> = {
  pension: 'wallet-outline',
  ration_card: 'card-outline',
  income_certificate: 'document-text-outline',
};

export default function FormsScreen() {
  const { t, language } = useSettings();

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

        <Text style={styles.title}>{t('forms.title')}</Text>
        <Text style={styles.body}>{t('forms.subtitle')}</Text>

        <View style={styles.list}>
          {FORM_LIST.map((template, index) => (
            <Animated.View key={template.code} entering={STAGGER_ENTER(index)}>
              <AnimatedPressable
                accessibilityRole="button"
                accessibilityLabel={`${localized(template.title, language)}. ${localized(template.subtitle, language)}`}
                scaleTo={0.98}
                onPress={() =>
                  router.push({ pathname: '/forms/[code]', params: { code: template.code } })
                }
                style={styles.card}
              >
                <View style={styles.iconBox}>
                  <Ionicons name={ICONS[template.code]} size={28} color={Colors.primary} />
                </View>
                <View style={styles.cardText}>
                  <Text style={styles.cardTitle}>{localized(template.title, language)}</Text>
                  <Text style={styles.cardSubtitle}>{localized(template.subtitle, language)}</Text>
                  <Text style={styles.startLabel}>{t('forms.start')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color={Colors.muted} />
              </AnimatedPressable>
            </Animated.View>
          ))}
        </View>

        <Text style={styles.note}>{t('formFlow.prepareOnly')}</Text>
        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </ScrollView>
      <BottomNavBar active="forms" />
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
  body: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.muted,
  },
  list: {
    gap: Spacing.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 96,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  pressed: {
    opacity: 0.85,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.text,
  },
  cardSubtitle: {
    fontSize: Type.small,
    lineHeight: 22,
    color: Colors.muted,
  },
  startLabel: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  note: {
    fontSize: Type.small,
    lineHeight: 22,
    color: Colors.muted,
  },
  disclaimer: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
    padding: Spacing.lg,
  },
});
