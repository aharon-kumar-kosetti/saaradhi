import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  ZoomIn,
} from 'react-native-reanimated';

/**
 * Centralized motion tokens for Saaradhi.
 * Elderly-first: calm, crisp, predictable, and always honors ReduceMotion.System.
 */
export const PRESS_SPRING = {
  damping: 18,
  stiffness: 320,
  mass: 0.7,
  reduceMotion: ReduceMotion.System,
} as const;

export const SWITCH_SPRING = {
  damping: 20,
  stiffness: 260,
  mass: 0.8,
  reduceMotion: ReduceMotion.System,
} as const;

export const LAYOUT_SPRING = {
  damping: 22,
  stiffness: 220,
  mass: 0.9,
  reduceMotion: ReduceMotion.System,
} as const;

export const DURATION = {
  fast: 160,
  normal: 240,
  slow: 340,
} as const;

export const EASE_OUT = Easing.out(Easing.cubic);

export const SMOOTH_LAYOUT = LinearTransition.springify()
  .damping(22)
  .stiffness(220)
  .reduceMotion(ReduceMotion.System);

export function STAGGER_ENTER(index: number) {
  return FadeInDown.delay(Math.min(index * 45, 220))
    .duration(DURATION.normal)
    .easing(EASE_OUT)
    .reduceMotion(ReduceMotion.System);
}

export const GENTLE_FADE_IN = FadeIn.duration(DURATION.normal)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.System);

export const GENTLE_FADE_OUT = FadeOut.duration(180)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.System);

export const CHECKMARK_ENTER = ZoomIn.springify()
  .damping(18)
  .stiffness(260)
  .reduceMotion(ReduceMotion.System);
