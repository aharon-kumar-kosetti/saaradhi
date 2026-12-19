import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Colors, Radius, Spacing } from '@/constants/tokens';

const FRAME_HEIGHT = 148;
const FRAME_WIDTH = 128;
const LINE_HEIGHT = 4;
// Line travels between these offsets inside the frame, with a small margin from each edge.
const SWEEP_TOP = 20;
const SWEEP_BOTTOM = FRAME_HEIGHT - SWEEP_TOP - LINE_HEIGHT;

/** A notice card with a purple scan line and three pulsing dots. Runs on the UI thread via Reanimated. */
export function LoadingAnimation() {
  const reducedMotion = useReducedMotion();
  const sweep = useSharedValue(0);
  const dot0 = useSharedValue(0);
  const dot1 = useSharedValue(0);
  const dot2 = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      sweep.value = 0.5;
      dot0.value = 0.6;
      dot1.value = 0.6;
      dot2.value = 0.6;
      return;
    }

    sweep.value = withRepeat(
      withSequence(
        withTiming(1, {
          duration: 1400,
          easing: Easing.inOut(Easing.quad),
          reduceMotion: ReduceMotion.System,
        }),
        withTiming(0, { duration: 0, reduceMotion: ReduceMotion.System }),
      ),
      -1,
      false,
    );

    const startDot = (dot: typeof dot0, index: number) => {
      dot.value = withRepeat(
        withSequence(
          withDelay(
            index * 180,
            withTiming(1, { duration: 360, reduceMotion: ReduceMotion.System }),
          ),
          withTiming(0, { duration: 360, reduceMotion: ReduceMotion.System }),
          withDelay(
            (2 - index) * 180,
            withTiming(0, { duration: 0, reduceMotion: ReduceMotion.System }),
          ),
        ),
        -1,
        false,
      );
    };

    startDot(dot0, 0);
    startDot(dot1, 1);
    startDot(dot2, 2);
  }, [dot0, dot1, dot2, reducedMotion, sweep]);

  const scanLineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(sweep.value, [0, 1], [SWEEP_TOP, SWEEP_BOTTOM]) }],
  }));

  const dot0Style = useAnimatedStyle(() => ({
    opacity: interpolate(dot0.value, [0, 1], [0.3, 1]),
    transform: [{ scale: interpolate(dot0.value, [0, 1], [1, 1.35]) }],
  }));

  const dot1Style = useAnimatedStyle(() => ({
    opacity: interpolate(dot1.value, [0, 1], [0.3, 1]),
    transform: [{ scale: interpolate(dot1.value, [0, 1], [1, 1.35]) }],
  }));

  const dot2Style = useAnimatedStyle(() => ({
    opacity: interpolate(dot2.value, [0, 1], [0.3, 1]),
    transform: [{ scale: interpolate(dot2.value, [0, 1], [1, 1.35]) }],
  }));

  return (
    <View accessibilityRole="progressbar" style={styles.wrapper}>
      <View style={styles.frame}>
        <Ionicons name="document-text-outline" size={64} color={Colors.primary} />
        <Animated.View style={[styles.scanLine, scanLineStyle]} />
      </View>
      <View style={styles.dots}>
        <Animated.View style={[styles.dot, dot0Style]} />
        <Animated.View style={[styles.dot, dot1Style]} />
        <Animated.View style={[styles.dot, dot2Style]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: Spacing.lg,
  },
  frame: {
    width: FRAME_WIDTH,
    height: FRAME_HEIGHT,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  scanLine: {
    position: 'absolute',
    top: 0,
    width: FRAME_WIDTH - Spacing.xl,
    height: LINE_HEIGHT,
    borderRadius: LINE_HEIGHT / 2,
    backgroundColor: Colors.primary,
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
});
