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
} from 'react-native-reanimated';

import { Type } from '@/constants/tokens';

const SPRING_CONFIG = {
  damping: 18,
  stiffness: 260,
  mass: 0.6,
  reduceMotion: ReduceMotion.System,
} as const;

interface TactilePressableProps {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityState?: AccessibilityState;
}

/**
 * Pressable wrapper with subtle UI-thread spring bounce (scale 0.97) and 48dp minimum touch target.
 * Respects system reduced-motion preferences.
 */
export function TactilePressable({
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
}: TactilePressableProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (disabled || reducedMotion) return;
    scale.value = withSpring(scaleTo, SPRING_CONFIG);
  };

  const handlePressOut = () => {
    if (reducedMotion) return;
    scale.value = withSpring(1, SPRING_CONFIG);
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
        style={({ pressed }) => [
          { minHeight: Type.touchTarget },
          style,
          pressed && !disabled && { opacity: 0.9 },
        ]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
