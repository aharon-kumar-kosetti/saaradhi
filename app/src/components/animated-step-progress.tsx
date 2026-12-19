import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Colors, Spacing, Type } from '@/constants/tokens';

interface AnimatedStepProgressProps {
  steps: readonly string[];
  currentStep: number;
}

const TRANSITION_MS = 260;

/**
 * Elderly-friendly step-by-step progress bar with segmented dots and gentle cross-fade + slide
 * for each pipeline stage. Runs on the UI thread and respects reduced motion.
 */
export function AnimatedStepProgress({ steps, currentStep }: AnimatedStepProgressProps) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);

  const clampedStep = Math.max(0, Math.min(currentStep, Math.max(0, steps.length - 1)));
  const targetRatio = steps.length > 0 ? (clampedStep + 1) / steps.length : 0;

  const progress = useSharedValue(targetRatio);
  const labelOpacity = useSharedValue(1);
  const labelTranslateY = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      progress.value = targetRatio;
      labelOpacity.value = 1;
      labelTranslateY.value = 0;
      return;
    }

    progress.value = withTiming(targetRatio, {
      duration: TRANSITION_MS,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });

    labelOpacity.value = 0;
    labelTranslateY.value = 10;
    labelOpacity.value = withTiming(1, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
    labelTranslateY.value = withTiming(0, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
  }, [clampedStep, labelOpacity, labelTranslateY, progress, reducedMotion, targetRatio]);

  const fillStyle = useAnimatedStyle(() => ({
    width: trackWidth > 0 ? progress.value * trackWidth : 0,
  }));

  const labelStyle = useAnimatedStyle(() => ({
    opacity: labelOpacity.value,
    transform: [{ translateY: labelTranslateY.value }],
  }));

  const handleTrackLayout = (event: LayoutChangeEvent) => {
    setTrackWidth(event.nativeEvent.layout.width);
  };

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: steps.length, now: clampedStep + 1 }}
      style={styles.container}
    >
      <View style={styles.track} onLayout={handleTrackLayout}>
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>

      <View style={styles.dots}>
        {steps.map((label, index) => {
          const isActive = index === clampedStep;
          const isCompleted = index < clampedStep;
          return (
            <StepDot
              key={`${index}-${label}`}
              active={isActive}
              completed={isCompleted}
              reducedMotion={reducedMotion}
            />
          );
        })}
      </View>

      <Animated.View style={[styles.labelWrapper, labelStyle]}>
        <Text style={styles.stepLabel}>{steps[clampedStep] ?? ''}</Text>
      </Animated.View>
    </View>
  );
}

interface StepDotProps {
  active: boolean;
  completed: boolean;
  reducedMotion: boolean;
}

function StepDot({ active, completed, reducedMotion }: StepDotProps) {
  const width = useSharedValue(active ? 26 : 10);

  useEffect(() => {
    const target = active ? 26 : 10;
    if (reducedMotion) {
      width.value = target;
      return;
    }
    width.value = withTiming(target, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
  }, [active, reducedMotion, width]);

  const dotStyle = useAnimatedStyle(() => ({
    width: width.value,
  }));

  return (
    <Animated.View
      style={[
        styles.dot,
        (active || completed) && styles.dotFilled,
        dotStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.md,
  },
  track: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(95, 107, 122, 0.16)',
    overflow: 'hidden',
  },
  fill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dot: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(95, 107, 122, 0.28)',
  },
  dotFilled: {
    backgroundColor: Colors.primary,
  },
  labelWrapper: {
    minHeight: Type.bodyLineHeight * 2,
    justifyContent: 'center',
  },
  stepLabel: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    fontWeight: '600',
    color: Colors.text,
    textAlign: 'center',
  },
});
