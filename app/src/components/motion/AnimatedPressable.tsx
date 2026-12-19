import type { ReactNode } from 'react';
import {
  Pressable,
  type AccessibilityRole,
  type AccessibilityState,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { DURATION, EASE_OUT, PRESS_SPRING } from '@/constants/motion';
import { Type } from '@/constants/tokens';

export interface AnimatedPressableProps {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  /** Target scale on press-in. Defaults to 0.97 (0.96 for primary buttons, 0.98 for large cards). */
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityState?: AccessibilityState;
}

/**
 * UI-thread tactile pressable with smooth scale + opacity dip on press-in and PRESS_SPRING release.
 * Enforces minimum 48dp touch target and honors system reduced-motion preferences.
 */
export function AnimatedPressable({
  children,
  onPress,
  disabled = false,
  scaleTo = 0.97,
  style,
  containerStyle,
  accessibilityRole = 'button',
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
}: AnimatedPressableProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const handlePressIn = () => {
    if (disabled) return;
    opacity.value = withTiming(0.92, {
      duration: DURATION.fast,
      easing: EASE_OUT,
      reduceMotion: ReduceMotion.System,
    });
    if (!reducedMotion) {
      scale.value = withSpring(scaleTo, PRESS_SPRING);
    }
  };

  const handlePressOut = () => {
    opacity.value = withTiming(1, {
      duration: DURATION.fast,
      easing: EASE_OUT,
      reduceMotion: ReduceMotion.System,
    });
    if (!reducedMotion) {
      scale.value = withSpring(1, PRESS_SPRING);
    }
  };

  return (
    <Animated.View style={[containerStyle, animatedStyle]}>
      <Pressable
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ ...accessibilityState, disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[{ minHeight: Type.touchTarget }, style]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
