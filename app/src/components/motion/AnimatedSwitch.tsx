import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { DURATION, EASE_OUT, SWITCH_SPRING } from '@/constants/motion';
import { Colors, Type } from '@/constants/tokens';

const TRACK_WIDTH = 56;
const TRACK_HEIGHT = 32;
const THUMB_SIZE = 24;
const TRACK_PADDING = 4;
const TRAVEL = TRACK_WIDTH - THUMB_SIZE - TRACK_PADDING * 2;

const INACTIVE_TRACK = 'rgba(95, 107, 122, 0.28)';

interface AnimatedSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel: string;
  accessibilityHint?: string;
}

/**
 * Custom Reanimated toggle switch using tokens.ts colors.
 * Track transitions via interpolateColor and thumb glides with SWITCH_SPRING + subtle stretch.
 */
export function AnimatedSwitch({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
}: AnimatedSwitchProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(value ? 1 : 0);
  const stretch = useSharedValue(1);

  useEffect(() => {
    const target = value ? 1 : 0;
    if (reducedMotion) {
      progress.value = target;
      stretch.value = 1;
      return;
    }

    progress.value = withSpring(target, SWITCH_SPRING);
    stretch.value = withSequence(
      withTiming(1.12, {
        duration: 90,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
      withTiming(1, {
        duration: DURATION.fast,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [progress, reducedMotion, stretch, value]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [INACTIVE_TRACK, Colors.primary]),
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.value * TRAVEL },
      { scaleX: stretch.value },
    ],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={[styles.hitArea, disabled && styles.disabled]}
    >
      <Animated.View style={[styles.track, trackStyle]}>
        <Animated.View style={[styles.thumb, thumbStyle]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hitArea: {
    minWidth: Type.touchTarget,
    minHeight: Type.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    padding: TRACK_PADDING,
    justifyContent: 'center',
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: Colors.background,
  },
});
