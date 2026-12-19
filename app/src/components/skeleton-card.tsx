import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { SkeletonBlock } from '@/components/motion/SkeletonBlock';
import { Colors, Radius, Spacing } from '@/constants/tokens';

export type SkeletonVariant = 'notice' | 'detail' | 'audit';

interface SkeletonCardProps {
  variant?: SkeletonVariant;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * Calm pulsing skeleton card using SkeletonBlock and existing surface/muted tones from tokens.ts.
 */
export function SkeletonCard({
  variant = 'notice',
  style,
  accessibilityLabel,
}: SkeletonCardProps) {
  if (variant === 'detail') {
    return (
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={accessibilityLabel}
        style={[styles.card, style]}
      >
        <SkeletonBlock width={112} height={26} borderRadius={13} />
        <SkeletonBlock width="72%" height={22} />
        <View style={styles.divider} />
        <SkeletonBlock width="92%" height={16} />
        <SkeletonBlock width="76%" height={16} />
        <SkeletonBlock width="52%" height={16} />
      </View>
    );
  }

  if (variant === 'audit') {
    return (
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={accessibilityLabel}
        style={[styles.card, style]}
      >
        <SkeletonBlock width="58%" height={20} />
        <SkeletonBlock width="44%" height={16} />
        <SkeletonBlock width="52%" height={16} />
      </View>
    );
  }

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      style={[styles.card, style]}
    >
      <View style={styles.rowBetween}>
        <SkeletonBlock width="58%" height={20} />
        <SkeletonBlock width={78} height={20} borderRadius={10} />
      </View>
      <SkeletonBlock width="44%" height={16} />
      <SkeletonBlock width="52%" height={16} />
    </View>
  );
}

interface SkeletonListProps {
  count?: number;
  variant?: SkeletonVariant;
  accessibilityLabel?: string;
}

/** Renders a vertical stack of SkeletonCard placeholders while list data loads. */
export function SkeletonList({
  count = 3,
  variant = 'notice',
  accessibilityLabel,
}: SkeletonListProps) {
  return (
    <View style={styles.list} accessibilityLabel={accessibilityLabel}>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonCard key={index} variant={variant} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(95, 107, 122, 0.12)',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(95, 107, 122, 0.12)',
    marginVertical: Spacing.xs,
  },
});
