import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SafeImage } from '@/components/safe-image';

import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import type { TKey } from '@/i18n/translations';
import { useEntryRoute } from '@/lib/auth-context';
import { speakAloud, stopSpeaking } from '@/lib/read-aloud';
import { useSettings } from '@/lib/settings-context';
import { CURRENT_CONSENT_VERSION } from '@/lib/storage';

interface Slide {
  id: string;
  image: ImageSourcePropType;
  titleKey: TKey;
  bodyKey: TKey;
  noteTitleKey: TKey;
  noteBodyKey: TKey;
  noteIcon: keyof typeof Ionicons.glyphMap;
  imageA11yKey: TKey;
}

const SLIDES: Slide[] = [
  {
    id: 'scan',
    image: require('../../assets/images/onboarding-scan.jpg'),
    titleKey: 'onboarding.s1.title',
    bodyKey: 'onboarding.s1.body',
    noteTitleKey: 'onboarding.s1.noteTitle',
    noteBodyKey: 'onboarding.s1.noteBody',
    noteIcon: 'shield-checkmark-outline',
    imageA11yKey: 'onboarding.s1.title',
  },
  {
    id: 'scam',
    image: require('../../assets/images/onboarding-scam.jpg'),
    titleKey: 'onboarding.s2.title',
    bodyKey: 'onboarding.s2.body',
    noteTitleKey: 'onboarding.s2.noteTitle',
    noteBodyKey: 'onboarding.s2.noteBody',
    noteIcon: 'search-outline',
    imageA11yKey: 'onboarding.s2.title',
  },
  {
    id: 'explain',
    image: require('../../assets/images/onboarding-explain.jpg'),
    titleKey: 'onboarding.s3.title',
    bodyKey: 'onboarding.s3.body',
    noteTitleKey: 'onboarding.s3.noteTitle',
    noteBodyKey: 'onboarding.s3.noteBody',
    noteIcon: 'volume-high-outline',
    imageA11yKey: 'onboarding.s3.title',
  },
  {
    id: 'voice',
    image: require('../../assets/images/onboarding-voice.jpg'),
    titleKey: 'onboarding.s4.title',
    bodyKey: 'onboarding.s4.body',
    noteTitleKey: 'onboarding.s4.noteTitle',
    noteBodyKey: 'onboarding.s4.noteBody',
    noteIcon: 'mic-outline',
    imageA11yKey: 'onboarding.s4.title',
  },
  {
    id: 'reminders',
    image: require('../../assets/images/onboarding-reminders.jpg'),
    titleKey: 'onboarding.s5.title',
    bodyKey: 'onboarding.s5.body',
    noteTitleKey: 'onboarding.s5.noteTitle',
    noteBodyKey: 'onboarding.s5.noteBody',
    noteIcon: 'notifications-outline',
    imageA11yKey: 'onboarding.s5.title',
  },
];

const LAST_INDEX = SLIDES.length - 1;

const CARD_BORDER = 1.5;

function SlideImage({
  source,
  width,
  height,
  accessibilityLabel,
  fallbackIcon,
}: {
  source: ImageSourcePropType;
  width: number;
  height: number;
  accessibilityLabel: string;
  fallbackIcon: keyof typeof Ionicons.glyphMap;
}) {
  const innerWidth = Math.max(0, width - CARD_BORDER * 2);
  const innerHeight = Math.max(0, height - CARD_BORDER * 2);

  return (
    <View style={[styles.imageCard, { width, height }]}>
      <SafeImage
        source={source}
        resizeMode="cover"
        fadeDuration={0}
        style={{ width: innerWidth, height: innerHeight, borderRadius: 18 }}
        accessibilityLabel={accessibilityLabel}
        fallbackIcon={fallbackIcon}
        iconSize={56}
        fallbackStyle={styles.imageFallback}
      />
    </View>
  );
}

export default function OnboardingScreen() {
  const { width, height } = useWindowDimensions();
  const { t, language, settings, completeOnboarding } = useSettings();
  const entryRoute = useEntryRoute();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const isReplay = next === 'back';

  const listRef = useRef<FlatList<Slide>>(null);
  const [step, setStep] = useState(0);
  const [speaking, setSpeaking] = useState(false);

  // Cap card height on shorter phones so the heading, note box, and Next button stay in view.
  const horizontalPad = Spacing.xl;
  const maxCardWidth = width - horizontalPad * 2;
  const cardHeight = Math.min(maxCardWidth * 0.94, Math.max(220, height * 0.38));

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const stopAudio = useCallback(() => {
    stopSpeaking();
    setSpeaking(false);
  }, []);

  const finish = useCallback(async () => {
    stopAudio();
    if (isReplay) {
      router.back();
      return;
    }
    await completeOnboarding();
    router.replace(settings.consentVersion >= CURRENT_CONSENT_VERSION ? entryRoute : '/consent');
  }, [completeOnboarding, entryRoute, isReplay, settings.consentVersion, stopAudio]);

  const goToStep = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(LAST_INDEX, index));
      if (clamped !== step) stopAudio();
      setStep(clamped);
      listRef.current?.scrollToIndex({ index: clamped, animated: true });
    },
    [step, stopAudio],
  );

  const onMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.round(event.nativeEvent.contentOffset.x / width);
      const clamped = Math.max(0, Math.min(LAST_INDEX, index));
      if (clamped !== step) {
        stopAudio();
        setStep(clamped);
      }
    },
    [step, stopAudio, width],
  );

  const toggleReadAloud = useCallback(() => {
    if (speaking) {
      stopAudio();
      return;
    }
    const slide = SLIDES[step];
    if (!slide) return;
    const text = `${t(slide.titleKey)}. ${t(slide.bodyKey)} ${t(slide.noteTitleKey)}. ${t(slide.noteBodyKey)}`;
    setSpeaking(true);
    speakAloud(text, language, {
      onDone: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  }, [language, speaking, step, stopAudio, t]);

  const isLast = step === LAST_INDEX;
  const primaryLabel = isLast
    ? isReplay
      ? t('onboarding.done')
      : t('onboarding.getStarted')
    : t('onboarding.next');

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top brand bar */}
      <View style={styles.header}>
        <Text style={styles.brand}>{t('app.name')}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isReplay ? t('common.close') : t('onboarding.skip')}
          onPress={() => void finish()}
          style={({ pressed }) => [styles.topPill, pressed && styles.pressed]}
        >
          <Ionicons
            name={isReplay ? 'close-outline' : 'play-skip-forward-outline'}
            size={18}
            color={Colors.primary}
          />
          <Text style={styles.topPillLabel}>
            {isReplay ? t('common.close') : t('onboarding.skip')}
          </Text>
        </Pressable>
      </View>

      {/* Numbered stepper (1 — 2 — 3 — 4 — 5) */}
      <View
        style={styles.stepper}
        accessibilityRole="progressbar"
        accessibilityLabel={`${t('onboarding.stepOf')} ${step + 1} / ${SLIDES.length}`}
        accessibilityValue={{ min: 1, max: SLIDES.length, now: step + 1 }}
      >
        {SLIDES.map((item, index) => {
          const active = index === step;
          const completed = index < step;
          return (
            <View key={item.id} style={index < LAST_INDEX ? styles.stepSegment : styles.stepSegmentLast}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('onboarding.stepOf')} ${index + 1}`}
                hitSlop={10}
                onPress={() => goToStep(index)}
                style={[
                  styles.stepCircle,
                  active && styles.stepCircleActive,
                  completed && styles.stepCircleDone,
                ]}
              >
                <Text
                  style={[
                    styles.stepNumber,
                    active && styles.stepNumberActive,
                    completed && styles.stepNumberDone,
                  ]}
                >
                  {index + 1}
                </Text>
              </Pressable>
              {index < LAST_INDEX ? (
                <View style={[styles.stepLine, completed && styles.stepLineDone]} />
              ) : null}
            </View>
          );
        })}
      </View>

      {/* Swipeable slides */}
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        initialNumToRender={SLIDES.length}
        removeClippedSubviews={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        style={styles.list}
        renderItem={({ item }) => (
          <ScrollView
            style={{ width }}
            contentContainerStyle={[styles.slideContent, { width }]}
            showsVerticalScrollIndicator={false}
          >
            <SlideImage
              source={item.image}
              width={maxCardWidth}
              height={cardHeight}
              accessibilityLabel={t(item.imageA11yKey)}
              fallbackIcon={item.noteIcon}
            />

            <View style={styles.copyBlock}>
              <Text style={styles.title}>{t(item.titleKey)}</Text>
              <Text style={styles.body}>{t(item.bodyKey)}</Text>
            </View>

            <View style={styles.noteCard}>
              <View style={styles.noteIconWrap}>
                <Ionicons name={item.noteIcon} size={22} color={Colors.primary} />
              </View>
              <View style={styles.noteTextWrap}>
                <Text style={styles.noteTitle}>{t(item.noteTitleKey)}</Text>
                <Text style={styles.noteBody}>{t(item.noteBodyKey)}</Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={speaking ? t('onboarding.stopAudio') : t('explain.readAloud')}
              onPress={toggleReadAloud}
              style={({ pressed }) => [styles.readAloud, pressed && styles.pressed]}
            >
              <Ionicons
                name={speaking ? 'stop-circle-outline' : 'volume-high-outline'}
                size={20}
                color={Colors.primary}
              />
              <Text style={styles.readAloudLabel}>
                {speaking ? t('onboarding.stopAudio') : t('explain.readAloud')}
              </Text>
            </Pressable>

            {item.id === 'reminders' ? (
              <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
            ) : null}
          </ScrollView>
        )}
      />

      {/* Bottom pagination dots + Next pill */}
      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          {step > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              onPress={() => goToStep(step - 1)}
              style={({ pressed }) => [styles.backCircle, pressed && styles.pressed]}
            >
              <Ionicons name="arrow-back" size={20} color={Colors.primary} />
            </Pressable>
          ) : null}

          <View style={styles.dots}>
            {SLIDES.map((item, index) => (
              <Pressable
                key={item.id}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`${t('onboarding.stepOf')} ${index + 1}`}
                onPress={() => goToStep(index)}
              >
                <View style={[styles.dot, index === step && styles.dotActive]} />
              </Pressable>
            ))}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={primaryLabel}
          onPress={() => (isLast ? void finish() : goToStep(step + 1))}
          style={({ pressed }): ViewStyle[] => [styles.nextPill, pressed ? styles.pressed : {}]}
        >
          <Text style={styles.nextLabel}>{primaryLabel}</Text>
          <Ionicons name={isLast && isReplay ? 'checkmark' : 'arrow-forward'} size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  brand: {
    fontSize: 26,
    fontWeight: '700',
    color: Colors.primary,
  },
  topPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: Type.touchTarget - 6,
    paddingHorizontal: Spacing.lg,
    borderRadius: 999,
    backgroundColor: '#F4F1FC',
  },
  topPillLabel: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.primary,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxl,
    paddingBottom: Spacing.lg,
  },
  stepSegment: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  stepSegmentLast: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: Colors.primary,
  },
  stepCircleDone: {
    backgroundColor: '#EDE9FE',
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  stepNumber: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280',
  },
  stepNumberActive: {
    color: '#FFFFFF',
  },
  stepNumberDone: {
    color: Colors.primary,
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 4,
  },
  stepLineDone: {
    backgroundColor: Colors.primary,
  },
  list: {
    flex: 1,
  },
  slideContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg,
    gap: Spacing.lg,
  },
  imageCard: {
    borderRadius: 20,
    borderWidth: CARD_BORDER,
    borderColor: Colors.primary,
    overflow: 'hidden',
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageFallback: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F1FC',
  },
  copyBlock: {
    gap: Spacing.sm,
  },
  title: {
    fontSize: 26,
    lineHeight: 33,
    fontWeight: '700',
    color: Colors.text,
  },
  body: {
    fontSize: Type.body,
    lineHeight: 26,
    color: Colors.muted,
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: '#C4B5FD',
    backgroundColor: '#FAF8FF',
  },
  noteIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteTextWrap: {
    flex: 1,
    gap: 2,
  },
  noteTitle: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  noteBody: {
    fontSize: 15,
    lineHeight: 21,
    color: Colors.muted,
  },
  readAloud: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 40,
    paddingHorizontal: Spacing.md,
    borderRadius: 999,
    backgroundColor: '#F4F1FC',
  },
  readAloudLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.primary,
  },
  disclaimer: {
    fontSize: 14,
    color: Colors.muted,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: '#F1F2F6',
    backgroundColor: Colors.background,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F4F1FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D6D9E4',
  },
  dotActive: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  nextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: 52,
    paddingHorizontal: Spacing.xl,
    borderRadius: 999,
    backgroundColor: Colors.primary,
  },
  nextLabel: {
    fontSize: Type.body,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
  },
});
