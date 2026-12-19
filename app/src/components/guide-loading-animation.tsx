import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Colors, Radius, Spacing } from '@/constants/tokens';

const CARD_WIDTH = 200;
const CARD_PADDING = 18;
const ROWS = 3;
const ROW_HEIGHT = 34;
const ROW_GAP = 16;
const BOX = 24;
const BAR_WIDTH = 104;
const BAR_HEIGHT = 10;
const WRITE_DURATION = 1500;
const HOLD_DURATION = 500;

interface GuideRowProps {
  index: number;
  write: SharedValue<number>;
}

function GuideRow({ index, write }: GuideRowProps) {
  const start = index / ROWS;
  const end = (index + 1) / ROWS;

  const barStyle = useAnimatedStyle(() => {
    const progress = interpolate(write.value, [start, end], [0, 1], Extrapolation.CLAMP);
    return {
      transform: [{ translateX: interpolate(progress, [0, 1], [-BAR_WIDTH, 0]) }],
    };
  });

  const penStyle = useAnimatedStyle(() => {
    const progress = interpolate(write.value, [start, end], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: interpolate(progress, [0, 0.08, 0.9, 1], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: interpolate(progress, [0, 1], [-BAR_WIDTH / 2, BAR_WIDTH / 2]) }],
    };
  });

  const boxFillStyle = useAnimatedStyle(() => {
    const progress = interpolate(write.value, [start, end], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: interpolate(progress, [0.72, 0.88], [0, 1], Extrapolation.CLAMP),
    };
  });

  const tickStyle = useAnimatedStyle(() => {
    const progress = interpolate(write.value, [start, end], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: interpolate(progress, [0.72, 0.88], [0, 1], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(progress, [0.72, 1], [0.2, 1], Extrapolation.CLAMP) }],
    };
  });

  return (
    <View style={styles.row}>
      <View style={styles.box}>
        <Animated.View style={[styles.boxFill, boxFillStyle]} />
        <Animated.View style={tickStyle}>
          <Ionicons name="checkmark" size={18} color={Colors.background} />
        </Animated.View>
      </View>
      <View style={styles.barTrack}>
        <Animated.View style={[styles.bar, barStyle]} />
        <Animated.View style={[styles.pen, penStyle]} />
      </View>
    </View>
  );
}

/** A small form card where a purple pen writes three lines and ticks each box. Runs on the UI thread. */
export function GuideLoadingAnimation() {
  const reducedMotion = useReducedMotion();
  const write = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      write.value = 1;
      return;
    }

    write.value = withRepeat(
      withSequence(
        withTiming(1, {
          duration: WRITE_DURATION,
          easing: Easing.inOut(Easing.quad),
          reduceMotion: ReduceMotion.System,
        }),
        withDelay(HOLD_DURATION, withTiming(0, { duration: 0, reduceMotion: ReduceMotion.System })),
      ),
      -1,
      false,
    );
  }, [reducedMotion, write]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(write.value, [0, 0.5, 1], [0.96, 1.02, 1]) }],
  }));

  const washStyle = useAnimatedStyle(() => ({
    opacity: interpolate(write.value, [0, 0.9, 1], [0, 0, 1], Extrapolation.CLAMP),
  }));

  const dotOuterStyle = useAnimatedStyle(() => ({
    opacity: interpolate(write.value, [0, 0.5, 1], [0.3, 0.5, 0.3], Extrapolation.CLAMP),
  }));

  const dotMiddleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(write.value, [0, 0.5, 1], [0.3, 1, 0.3], Extrapolation.CLAMP),
  }));

  return (
    <View accessibilityRole="progressbar" style={styles.stage}>
      <Animated.View style={[styles.card, cardStyle]}>
        {Array.from({ length: ROWS }, (_, index) => (
          <GuideRow key={index} index={index} write={write} />
        ))}
        <Animated.View pointerEvents="none" style={[styles.tickWash, washStyle]} />
      </Animated.View>
      <View style={styles.dots}>
        <Animated.View style={[styles.dot, dotOuterStyle]} />
        <Animated.View style={[styles.dot, dotMiddleStyle]} />
        <Animated.View style={[styles.dot, dotOuterStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    gap: Spacing.lg,
  },
  card: {
    width: CARD_WIDTH,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    padding: CARD_PADDING,
    gap: ROW_GAP,
  },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  box: {
    width: BOX,
    height: BOX,
    borderRadius: BOX / 2,
    backgroundColor: 'rgba(95, 107, 122, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  boxFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.primary,
  },
  barTrack: {
    width: BAR_WIDTH,
    height: BAR_HEIGHT,
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: BAR_HEIGHT / 2,
    backgroundColor: 'rgba(95, 107, 122, 0.18)',
  },
  bar: {
    width: BAR_WIDTH,
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    backgroundColor: 'rgba(91, 46, 191, 0.4)',
  },
  pen: {
    position: 'absolute',
    left: BAR_WIDTH / 2 - 7,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.background,
  },
  tickWash: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: Radius.lg,
    borderWidth: 2,
    borderColor: Colors.primary,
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
