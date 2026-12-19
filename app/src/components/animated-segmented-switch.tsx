import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Colors, Radius, Spacing, Type } from '@/constants/tokens';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface AnimatedSegmentedSwitchProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function AnimatedSegmentedSwitch<T extends string>({
  options,
  value,
  onChange,
}: AnimatedSegmentedSwitchProps<T>) {
  const [containerWidth, setContainerWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const segmentWidth = containerWidth > 0 ? (containerWidth - Spacing.xs * 2) / options.length : 0;
  const translateX = useSharedValue(0);

  useEffect(() => {
    if (segmentWidth > 0) {
      translateX.value = withTiming(activeIndex * segmentWidth, { duration: 180 });
    }
  }, [activeIndex, segmentWidth, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      style={styles.track}
      onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}
      accessibilityRole="tablist"
    >
      {segmentWidth > 0 ? (
        <Animated.View style={[styles.indicator, { width: segmentWidth }, indicatorStyle]} />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={styles.tab}
          >
            <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    padding: Spacing.xs,
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: Spacing.xs,
    bottom: Spacing.xs,
    left: Spacing.xs,
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
  },
  tab: {
    flex: 1,
    minHeight: Type.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  label: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.text,
  },
  labelSelected: {
    color: Colors.background,
  },
});
