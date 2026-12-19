import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Colors, Radius, Spacing } from '@/constants/tokens';

export type SkeletonVariant = 'notice' | 'detail' | 'audit';

interface SkeletonCardProps {
  variant?: SkeletonVariant;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const PULSE_DURATION_MS = 900;

/**
 * Calm pulsing skeleton placeholder using existing surface and muted tones from tokens.ts.
 * Stays static when system reduced-motion is enabled.
 */
export function SkeletonCard({
  variant = 'notice',
  style,
  accessibilityLabel,
}: SkeletonCardProps) {
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(reducedMotion ? 0.7 : 0.45);

  useEffect(() => {
    if (reducedMotion) {
      pulse.value = 0.7;
      return;
    }

    pulse.value = withRepeat(
      withSequence(
        withTiming(0.95, {
          duration: PULSE_DURATION_MS,
          easing: Easing.inOut(Easing.ease),
          reduceMotion: ReduceMotion.System,
        }),
        withTiming(0.45, {
          duration: PULSE_DURATION_MS,
          easing: Easing.inOut(Easing.ease),
          reduceMotion: ReduceMotion.System,
        }),
      ),
      -1,
      false,
    );
  }, [pulse, reducedMotion]);

  const boneStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  if (variant === 'detail') {
    return (
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={accessibilityLabel}
        style={[styles.card, style]}
      >
        <Animated.View style={[styles.bone, styles.pill, boneStyle]} />
        <Animated.View style={[styles.bone, styles.headingLine, boneStyle]} />
        <View style={styles.divider} />
        <Animated.View style={[styles.bone, styles.bodyLineWide, boneStyle]} />
        <Animated.View style={[styles.bone, styles.bodyLineMid, boneStyle]} />
        <Animated.View style={[styles.bone, styles.bodyLineShort, boneStyle]} />
      </View>
    );
  }

  if (variant === 'audit') {
    return (
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={accessibilityLabel}
        style={[styles.card, style]}
      >
        <Animated.View style={[styles.bone, styles.titleLine, boneStyle]} />
        <Animated.View style={[styles.bone, styles.metaLine, boneStyle]} />
        <Animated.View style={[styles.bone, styles.bodyLineShort, boneStyle]} />
      </View>
    );
  }

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      style={[styles.card, style]}
    >
      <View style={styles.rowBetween}>
        <Animated.View style={[styles.bone, styles.titleLine, boneStyle]} />
        <Animated.View style={[styles.bone, styles.chip, boneStyle]} />
      </View>
      <Animated.View style={[styles.bone, styles.metaLine, boneStyle]} />
      <Animated.View style={[styles.bone, styles.bodyLineShort, boneStyle]} />
    </View>
  );
}

interface SkeletonListProps {
  count?: number;
  variant?: SkeletonVariant;
  accessibilityLabel?: string;
}

/** Renders a vertical stack of SkeletonCard placeholders while list data loads. */
export function SkeletonList({
  count = 3,
  variant = 'notice',
  accessibilityLabel,
}: SkeletonListProps) {
  return (
    <View style={styles.list} accessibilityLabel={accessibilityLabel}>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonCard key={index} variant={variant} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(95, 107, 122, 0.12)',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  bone: {
    backgroundColor: 'rgba(95, 107, 122, 0.16)',
    borderRadius: Radius.md,
  },
  pill: {
    width: 112,
    height: 26,
    borderRadius: 13,
  },
  headingLine: {
    width: '72%',
    height: 22,
  },
  titleLine: {
    width: '58%',
    height: 20,
  },
  chip: {
    width: 78,
    height: 20,
    borderRadius: 10,
  },
  metaLine: {
    width: '44%',
    height: 16,
  },
  bodyLineWide: {
    width: '92%',
    height: 16,
  },
  bodyLineMid: {
    width: '76%',
    height: 16,
  },
  bodyLineShort: {
    width: '52%',
    height: 16,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(95, 107, 122, 0.12)',
    marginVertical: Spacing.xs,
  },
});
