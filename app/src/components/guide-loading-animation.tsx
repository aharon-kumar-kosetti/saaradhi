import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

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

/** A small form card where a purple pen writes three lines and ticks each box. Loops while mounted. */
export function GuideLoadingAnimation() {
  const [write] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(write, {
          toValue: 1,
          duration: WRITE_DURATION,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(HOLD_DURATION),
        Animated.timing(write, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [write]);

  const cardScale = write.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.96, 1.02, 1],
  });

  return (
    <View accessibilityRole="progressbar" style={styles.stage}>
      <Animated.View style={[styles.card, { transform: [{ scale: cardScale }] }]}>
        {Array.from({ length: ROWS }, (_, index) => {
          const rowProgress = write.interpolate({
            inputRange: [index / ROWS, (index + 1) / ROWS],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          });
          const barTranslateX = rowProgress.interpolate({
            inputRange: [0, 1],
            outputRange: [-BAR_WIDTH, 0],
          });
          const penTranslateX = rowProgress.interpolate({
            inputRange: [0, 1],
            outputRange: [-BAR_WIDTH / 2, BAR_WIDTH / 2],
          });
          const penOpacity = rowProgress.interpolate({
            inputRange: [0, 0.08, 0.9, 1],
            outputRange: [0, 1, 1, 0],
            extrapolate: 'clamp',
          });
          const tickScale = rowProgress.interpolate({
            inputRange: [0.72, 1],
            outputRange: [0.2, 1],
            extrapolate: 'clamp',
          });
          const tickOpacity = rowProgress.interpolate({
            inputRange: [0.72, 0.88],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          });
          return (
            <View key={index} style={styles.row}>
              <View style={styles.box}>
                <Animated.View style={[styles.boxFill, { opacity: tickOpacity }]} />
                <Animated.View
                  style={{
                    opacity: tickOpacity,
                    transform: [{ scale: tickScale }],
                  }}
                >
                  <Ionicons name="checkmark" size={18} color={Colors.background} />
                </Animated.View>
              </View>
              <View style={styles.barTrack}>
                <Animated.View
                  style={[styles.bar, { transform: [{ translateX: barTranslateX }] }]}
                />
                <Animated.View
                  style={[styles.pen, { opacity: penOpacity, transform: [{ translateX: penTranslateX }] }]}
                />
              </View>
            </View>
          );
        })}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.tickWash,
            {
              opacity: write.interpolate({
                inputRange: [0, 0.9, 1],
                outputRange: [0, 0, 1],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
      </Animated.View>
      <View style={styles.dots}>
        {[0, 1, 2].map((index) => (
          <Animated.View
            key={index}
            style={[
              styles.dot,
              {
                opacity: write.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: index === 1 ? [0.3, 1, 0.3] : [0.3, 0.5, 0.3],
                  extrapolate: 'clamp',
                }),
              },
            ]}
          />
        ))}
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
    backgroundColor: '#E4E7EF',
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
    backgroundColor: '#E4E7EF',
  },
  bar: {
    width: BAR_WIDTH,
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    backgroundColor: '#B9A6E8',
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
