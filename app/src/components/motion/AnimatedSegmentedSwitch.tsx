import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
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

import { DURATION, EASE_OUT, SWITCH_SPRING } from '@/constants/motion';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentLayout {
  x: number;
  width: number;
}

interface AnimatedSegmentedSwitchProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smooth segmented option switcher. Measures each option via onLayout and glides
 * the active pill using SWITCH_SPRING while animating label opacity.
 */
export function AnimatedSegmentedSwitch<T extends string>({
  options,
  value,
  onChange,
  style,
}: AnimatedSegmentedSwitchProps<T>) {
  const reducedMotion = useReducedMotion();
  const [layouts, setLayouts] = useState<Partial<Record<T, SegmentLayout>>>({});
  const initialized = useRef(false);

  const pillX = useSharedValue(0);
  const pillWidth = useSharedValue(0);
  const pillOpacity = useSharedValue(0);

  useEffect(() => {
    const target = layouts[value];
    if (!target) return;

    if (!initialized.current || reducedMotion) {
      initialized.current = true;
      pillX.value = target.x;
      pillWidth.value = target.width;
      pillOpacity.value = 1;
      return;
    }

    pillOpacity.value = 1;
    pillX.value = withSpring(target.x, SWITCH_SPRING);
    pillWidth.value = withSpring(target.width, SWITCH_SPRING);
  }, [layouts, pillOpacity, pillWidth, pillX, reducedMotion, value]);

  const pillStyle = useAnimatedStyle(() => ({
    opacity: pillOpacity.value,
    width: pillWidth.value,
    transform: [{ translateX: pillX.value }],
  }));

  const handleLayout = (optionValue: T) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    setLayouts((prev) => {
      const existing = prev[optionValue];
      if (existing && existing.x === x && existing.width === width) {
        return prev;
      }
      return { ...prev, [optionValue]: { x, width } };
    });
  };

  return (
    <View accessibilityRole="tablist" style={[styles.track, style]}>
      <Animated.View pointerEvents="none" style={[styles.activePill, pillStyle]} />

      {options.map((option) => {
        const selected = option.value === value;
        return (
          <View key={option.value} style={styles.slot} onLayout={handleLayout(option.value)}>
            <SegmentItem
              label={option.label}
              selected={selected}
              onPress={() => {
                if (!selected) onChange(option.value);
              }}
            />
          </View>
        );
      })}
    </View>
  );
}

interface SegmentItemProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

function SegmentItem({ label, selected, onPress }: SegmentItemProps) {
  const opacity = useSharedValue(selected ? 1 : 0.72);

  useEffect(() => {
    opacity.value = withTiming(selected ? 1 : 0.72, {
      duration: DURATION.fast,
      easing: EASE_OUT,
      reduceMotion: ReduceMotion.System,
    });
  }, [opacity, selected]);

  const textStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={styles.button}
    >
      <Animated.View style={textStyle}>
        <Text numberOfLines={1} style={[styles.label, selected && styles.labelActive]}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.xs,
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(95, 107, 122, 0.14)',
  },
  activePill: {
    position: 'absolute',
    top: Spacing.xs,
    bottom: Spacing.xs,
    left: 0,
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(91, 46, 191, 0.24)',
  },
  slot: {
    flex: 1,
  },
  button: {
    minHeight: Type.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  label: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.muted,
  },
  labelActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
});
