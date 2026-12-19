import { useEffect } from 'react';
import { StyleSheet, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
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

import { Radius } from '@/constants/tokens';

const PULSE_DURATION_MS = 900;

interface SkeletonBlockProps {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Gentle pulsing skeleton block (0.45 <-> 0.85, 900ms loop) using existing neutral surface/muted
 * tones from tokens.ts. Stays static when system reduced-motion is enabled.
 */
export function SkeletonBlock({
  width = '100%',
  height = 16,
  borderRadius = Radius.md,
  style,
}: SkeletonBlockProps) {
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(reducedMotion ? 0.68 : 0.45);

  useEffect(() => {
    if (reducedMotion) {
      pulse.value = 0.68;
      return;
    }

    pulse.value = withRepeat(
      withSequence(
        withTiming(0.85, {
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

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <Animated.View
      style={[
        styles.block,
        { width, height, borderRadius },
        style,
        animatedStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: 'rgba(95, 107, 122, 0.16)',
  },
});
