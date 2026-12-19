import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/tokens';

const FRAME_HEIGHT = 148;
const FRAME_WIDTH = 128;
const LINE_HEIGHT = 4;
// Line travels between these offsets inside the frame, with a small margin from each edge.
const SWEEP_TOP = 20;
const SWEEP_BOTTOM = FRAME_HEIGHT - SWEEP_TOP - LINE_HEIGHT;

/** A notice card with a purple scan line and three pulsing dots. Loops while mounted. */
export function LoadingAnimation() {
  const [sweep] = useState(() => new Animated.Value(0));
  const [dots] = useState(() => [
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]);

  useEffect(() => {
    const sweepLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(sweep, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    sweepLoop.start();

    const dotLoops = dots.map((dot, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 180),
          Animated.timing(dot, { toValue: 1, duration: 360, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0, duration: 360, useNativeDriver: true }),
          Animated.delay((dots.length - 1 - index) * 180),
        ]),
      ),
    );
    dotLoops.forEach((loop) => loop.start());

    return () => {
      sweepLoop.stop();
      dotLoops.forEach((loop) => loop.stop());
    };
  }, [dots, sweep]);

  const lineTranslateY = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [SWEEP_TOP, SWEEP_BOTTOM],
  });

  return (
    <View accessibilityRole="progressbar" style={styles.wrapper}>
      <View style={styles.frame}>
        <Ionicons name="document-text-outline" size={64} color={Colors.primary} />
        <Animated.View
          style={[styles.scanLine, { transform: [{ translateY: lineTranslateY }] }]}
        />
      </View>
      <View style={styles.dots}>
        {dots.map((dot, index) => (
          <Animated.View
            key={index}
            style={[
              styles.dot,
              {
                opacity: dot.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
                transform: [
                  { scale: dot.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) },
                ],
              },
            ]}
          />
        ))}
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
