import React, { useEffect, useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '@/constants/tokens';
import { openVoiceAssistant } from '@/lib/voice-assistant';

const SIZE = 56;
const MARGIN = 16;

export interface FloatingVoiceAssistantProps {
  accessibilityLabel?: string;
  onPress?: () => void;
}

export default function FloatingVoiceAssistant({
  accessibilityLabel = 'Voice Assistant',
  onPress,
}: FloatingVoiceAssistantProps) {
  const window = useWindowDimensions();
  const width = window.width > 0 ? window.width : 360;
  const height = window.height > 0 ? window.height : 640;

  const initialX = width - SIZE - MARGIN;
  const initialY = height - SIZE - MARGIN;
  const pan = useRef(new Animated.ValueXY({ x: initialX, y: initialY })).current;
  const scale = useRef(new Animated.Value(1)).current;
  const movedRef = useRef(false);
  const positionRef = useRef({ x: initialX, y: initialY });
  const lastTapRef = useRef(0);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.05, duration: 1000, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scale]);

  const clamp = (x: number, y: number) => {
    const maxX = Math.max(MARGIN, width - SIZE - MARGIN);
    const maxY = Math.max(MARGIN, height - SIZE - MARGIN);
    return {
      x: Math.min(Math.max(x, MARGIN), maxX),
      y: Math.min(Math.max(y, MARGIN), maxY),
    };
  };

  const handleTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) return;
    lastTapRef.current = now;
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.92, duration: 80, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();
    if (onPress) {
      onPress();
    } else {
      openVoiceAssistant();
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_evt, gesture) =>
        Math.abs(gesture.dx) > 2 || Math.abs(gesture.dy) > 2,
      onPanResponderGrant: () => {
        movedRef.current = false;
        pan.setOffset({ x: positionRef.current.x, y: positionRef.current.y });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (evt, gesture) => {
        if (Math.abs(gesture.dx) > 4 || Math.abs(gesture.dy) > 4) {
          movedRef.current = true;
        }
        Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false })(evt, gesture);
      },
      onPanResponderRelease: (_evt, gesture) => {
        pan.flattenOffset();
        const nextX = positionRef.current.x + gesture.dx;
        const nextY = positionRef.current.y + gesture.dy;
        const clamped = clamp(nextX, nextY);
        positionRef.current = clamped;
        Animated.spring(pan, {
          toValue: clamped,
          useNativeDriver: false,
          friction: 6,
          tension: 80,
        }).start();
        if (!movedRef.current) {
          handleTap();
        }
      },
    }),
  ).current;

  return (
    <Animated.View
      style={[styles.container, { transform: [{ translateX: pan.x }, { translateY: pan.y }] }]}
      {...panResponder.panHandlers}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityHint="Opens the voice assistant"
          style={styles.button}
          onPress={handleTap}
        >
          <Ionicons name="mic" size={24} color="#FFFFFF" />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 9999,
  },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
});
