import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/tokens';

const DURATION = 1100;
const BADGE = 96;
const RIPPLE_PEAK = 1.9;
const DOT_COUNT = 8;
const DOT_START = BADGE / 2 + 6;
const DOT_TRAVEL = 58;

const DOT_ANGLES = Array.from({ length: DOT_COUNT }, (_, index) => (index * Math.PI * 2) / DOT_COUNT);

/** A purple badge that grows, ripple rings that spread, a check that pops, and dots that burst out.
 * Calls `onDone` after the first play, then keeps a slow halo pulse while the screen waits. */
export function SaveSuccessAnimation({ onDone }: { onDone?: () => void }) {
  const [progress] = useState(() => new Animated.Value(0));
  const [check] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));
  const idleLoop = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    const timeline = Animated.parallel([
      Animated.timing(progress, {
        toValue: 1,
        duration: DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(220),
        Animated.spring(check, {
          toValue: 1,
          friction: 4,
          tension: 120,
          useNativeDriver: true,
        }),
      ]),
    ]);

    timeline.start(({ finished }) => {
      if (!finished) return;
      onDone?.();
      // The save may still be running, so keep a soft halo moving until the screen leaves.
      const idle = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1,
            duration: 1000,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      );
      idleLoop.current = idle;
      idle.start();
    });

    return () => {
      timeline.stop();
      idleLoop.current?.stop();
    };
  }, [check, onDone, progress, pulse]);

  const badgeScale = progress.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0.2, 1.08, 1],
    extrapolate: 'clamp',
  });
  const badgeOpacity = progress.interpolate({
    inputRange: [0, 0.2],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const rippleScale = progress.interpolate({
    inputRange: [0.15, 1],
    outputRange: [1, RIPPLE_PEAK],
    extrapolate: 'clamp',
  });
  const rippleOpacity = progress.interpolate({
    inputRange: [0, 0.2, 0.9, 1],
    outputRange: [0, 0.45, 0.12, 0],
    extrapolate: 'clamp',
  });
  const checkScale = check.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 1],
  });
  const checkOpacity = check.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 1, 1],
    extrapolate: 'clamp',
  });
  const haloScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.45],
  });
  const haloOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0],
  });

  return (
    <View accessible={false} style={styles.stage}>
      <Animated.View
        style={[
          styles.ripple,
          { opacity: rippleOpacity, transform: [{ scale: rippleScale }] },
        ]}
      />
      <Animated.View
        style={[
          styles.ripple,
          styles.rippleLate,
          { opacity: rippleOpacity, transform: [{ scale: rippleScale }] },
        ]}
      />
      {DOT_ANGLES.map((angle, index) => {
        const travel = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [DOT_START, DOT_START + DOT_TRAVEL],
          extrapolate: 'clamp',
        });
        const dotOpacity = progress.interpolate({
          inputRange: [0, 0.15, 0.65, 1],
          outputRange: [0, 0.85, 0.85, 0],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View
            key={index}
            style={[
              styles.dot,
              {
                opacity: dotOpacity,
                transform: [
                  { translateX: Animated.multiply(travel, Math.cos(angle)) },
                  { translateY: Animated.multiply(travel, Math.sin(angle)) },
                ],
              },
            ]}
          />
        );
      })}
      <Animated.View
        style={[
          styles.halo,
          { opacity: haloOpacity, transform: [{ scale: haloScale }] },
        ]}
      />
      <Animated.View
        style={[
          styles.badge,
          { opacity: badgeOpacity, transform: [{ scale: badgeScale }] },
        ]}
      >
        <Animated.View style={{ opacity: checkOpacity, transform: [{ scale: checkScale }] }}>
          <Ionicons name="checkmark" size={56} color={Colors.background} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    width: 230,
    height: 230,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ripple: {
    position: 'absolute',
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    borderWidth: 3,
    borderColor: Colors.primary,
  },
  rippleLate: {
    borderWidth: 2,
  },
  halo: {
    position: 'absolute',
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    backgroundColor: Colors.primary,
  },
  dot: {
    position: 'absolute',
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: Colors.primary,
  },
});
