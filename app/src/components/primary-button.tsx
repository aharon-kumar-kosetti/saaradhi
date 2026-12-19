import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { AnimatedPressable } from '@/components/motion/AnimatedPressable';
import { Colors, Radius, Type } from '@/constants/tokens';

interface Props {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  accessibilityHint?: string;
  disabled?: boolean;
  busy?: boolean;
}

/** One big tappable action with tactile spring feedback. Icons always paired with a label. */
export function PrimaryButton({
  label,
  icon,
  onPress,
  variant = 'primary',
  accessibilityHint,
  disabled = false,
  busy = false,
}: Props) {
  const isPrimary = variant === 'primary';
  const tint = isPrimary ? Colors.background : Colors.primary;
  const isDisabled = disabled || busy;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy }}
      disabled={isDisabled}
      scaleTo={0.96}
      onPress={onPress}
      style={[
        styles.button,
        isPrimary ? styles.primary : styles.secondary,
        isDisabled && styles.disabled,
      ]}
    >
      <View style={styles.content}>
        {busy ? (
          <ActivityIndicator color={tint} />
        ) : (
          <>
            {icon ? <Ionicons name={icon} size={26} color={tint} /> : null}
            <Text style={[styles.label, { color: tint }]}>{label}</Text>
          </>
        )}
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: Type.primaryButtonHeight,
    borderRadius: Radius.lg,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primary: {
    backgroundColor: Colors.primary,
  },
  secondary: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  disabled: {
    opacity: 0.5,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  label: {
    fontSize: Type.body,
    fontWeight: '700',
  },
});
