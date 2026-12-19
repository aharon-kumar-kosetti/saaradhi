import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AnimatedPressable } from '@/components/motion/AnimatedPressable';
import {
  DURATION,
  EASE_OUT,
  GENTLE_FADE_IN,
  GENTLE_FADE_OUT,
  SMOOTH_LAYOUT,
} from '@/constants/motion';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';

interface AnimatedAccordionProps {
  title: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  children: ReactNode;
  defaultExpanded?: boolean;
  expanded?: boolean;
  onToggle?: (next: boolean) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smoothly expanding/collapsing section using SMOOTH_LAYOUT, FadeIn/FadeOut, and a rotating
 * chevron (0deg -> 180deg) so surrounding content reflows without abrupt jumps.
 */
export function AnimatedAccordion({
  title,
  subtitle,
  icon,
  children,
  defaultExpanded = true,
  expanded: controlledExpanded,
  onToggle,
  style,
}: AnimatedAccordionProps) {
  const reducedMotion = useReducedMotion();
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(defaultExpanded);
  const isExpanded = controlledExpanded ?? uncontrolledExpanded;

  const rotation = useSharedValue(isExpanded ? 180 : 0);

  useEffect(() => {
    const target = isExpanded ? 180 : 0;
    if (reducedMotion) {
      rotation.value = target;
      return;
    }
    rotation.value = withTiming(target, {
      duration: DURATION.normal,
      easing: EASE_OUT,
      reduceMotion: ReduceMotion.System,
    });
  }, [isExpanded, reducedMotion, rotation]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const handleToggle = () => {
    const next = !isExpanded;
    if (controlledExpanded === undefined) {
      setUncontrolledExpanded(next);
    }
    onToggle?.(next);
  };

  return (
    <Animated.View layout={SMOOTH_LAYOUT} style={[styles.container, style]}>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: isExpanded }}
        onPress={handleToggle}
        scaleTo={0.98}
        style={styles.header}
      >
        <View style={styles.headerLeft}>
          {icon ? <Ionicons name={icon} size={22} color={Colors.primary} /> : null}
          <View style={styles.titleBlock}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
        </View>
        <Animated.View style={chevronStyle}>
          <Ionicons name="chevron-down" size={22} color={Colors.muted} />
        </Animated.View>
      </AnimatedPressable>

      {isExpanded ? (
        <Animated.View
          entering={GENTLE_FADE_IN}
          exiting={GENTLE_FADE_OUT}
          layout={SMOOTH_LAYOUT}
          style={styles.body}
        >
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  header: {
    minHeight: Type.touchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.text,
  },
  subtitle: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  body: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    gap: Spacing.sm,
  },
});
