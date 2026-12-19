import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { AnimatedPressable } from '@/components/motion/AnimatedPressable';
import { SWITCH_SPRING } from '@/constants/motion';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import { useAuth } from '@/lib/api-auth-context';
import { useSettings } from '@/lib/settings-context';

export type NavTabKey = 'home' | 'forms' | 'settings' | 'audit';

interface TabItem {
  key: NavTabKey;
  path: '/home' | '/forms' | '/settings' | '/audit';
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}

interface TabLayout {
  x: number;
  width: number;
}

const SPRING_CONFIG = {
  damping: 20,
  stiffness: 240,
  mass: 0.7,
  reduceMotion: ReduceMotion.System,
} as const;

interface BottomNavBarProps {
  active: NavTabKey;
}

/**
 * Primary bottom navigation bar with an animated UI-thread active-tab indicator pill
 * and tactile spring press feedback on each tab.
 */
export function BottomNavBar({ active }: BottomNavBarProps) {
  const { t } = useSettings();
  const { user } = useAuth();
  const reducedMotion = useReducedMotion();

  const [layouts, setLayouts] = useState<Partial<Record<NavTabKey, TabLayout>>>({});
  const hasInitialized = useRef(false);

  const indicatorX = useSharedValue(0);
  const indicatorWidth = useSharedValue(0);
  const indicatorOpacity = useSharedValue(0);

  const tabs: TabItem[] = [
    {
      key: 'home',
      path: '/home',
      label: t('nav.home'),
      icon: 'home-outline',
      activeIcon: 'home',
    },
    {
      key: 'forms',
      path: '/forms',
      label: t('nav.forms'),
      icon: 'document-text-outline',
      activeIcon: 'document-text',
    },
    {
      key: 'settings',
      path: '/settings',
      label: t('nav.settings'),
      icon: 'settings-outline',
      activeIcon: 'settings',
    },
    ...(user?.role === 'admin'
      ? [
          {
            key: 'audit' as const,
            path: '/audit' as const,
            label: t('nav.audit'),
            icon: 'shield-checkmark-outline' as const,
            activeIcon: 'shield-checkmark' as const,
          },
        ]
      : []),
  ];

  useEffect(() => {
    const target = layouts[active];
    if (!target) return;

    if (!hasInitialized.current || reducedMotion) {
      hasInitialized.current = true;
      indicatorX.value = target.x;
      indicatorWidth.value = target.width;
      indicatorOpacity.value = 1;
      return;
    }

    indicatorOpacity.value = 1;
    indicatorX.value = withSpring(target.x, SWITCH_SPRING);
    indicatorWidth.value = withSpring(target.width, SWITCH_SPRING);
  }, [active, indicatorOpacity, indicatorWidth, indicatorX, layouts, reducedMotion]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorOpacity.value,
    width: indicatorWidth.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  const handleTabLayout = (key: NavTabKey) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    setLayouts((prev) => {
      const existing = prev[key];
      if (existing && existing.x === x && existing.width === width) {
        return prev;
      }
      return { ...prev, [key]: { x, width } };
    });
  };

  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      <View style={styles.track}>
        <Animated.View pointerEvents="none" style={[styles.indicator, indicatorStyle]}>
          <View style={styles.underline} />
        </Animated.View>

        {tabs.map((tab) => {
          const isActive = tab.key === active;
          return (
            <View key={tab.key} style={styles.tabSlot} onLayout={handleTabLayout(tab.key)}>
              <AnimatedPressable
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: isActive }}
                scaleTo={0.96}
                onPress={() => {
                  if (!isActive) {
                    router.replace(tab.path);
                  }
                }}
                style={styles.tabButton}
              >
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.icon}
                  size={22}
                  color={isActive ? Colors.primary : Colors.muted}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.tabLabel, isActive && styles.tabLabelActive]}
                >
                  {tab.label}
                </Text>
              </AnimatedPressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: 'rgba(95, 107, 122, 0.16)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 0,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(91, 46, 191, 0.1)',
    alignItems: 'center',
  },
  underline: {
    width: '56%',
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  tabSlot: {
    flex: 1,
  },
  tabButton: {
    minHeight: Type.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.xs,
    gap: 2,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.muted,
  },
  tabLabelActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
});
