import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type ImageProps,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Colors, Spacing, Type } from '@/constants/tokens';

interface SafeImageProps extends Omit<ImageProps, 'source' | 'onError'> {
  source: ImageSourcePropType | null | undefined;
  fallbackIcon?: keyof typeof Ionicons.glyphMap;
  fallbackLabel?: string;
  fallbackStyle?: StyleProp<ViewStyle>;
  iconSize?: number;
}

function isUsableSource(source: ImageSourcePropType | null | undefined): source is ImageSourcePropType {
  if (source === null || source === undefined) return false;
  if (typeof source === 'number') return true;
  if (Array.isArray(source)) return source.length > 0;
  if (typeof source === 'object' && 'uri' in source) {
    return typeof source.uri === 'string' && source.uri.trim().length > 0;
  }
  return true;
}

function sourceKeyOf(source: ImageSourcePropType | null | undefined): string {
  if (source === null || source === undefined) return 'none';
  if (typeof source === 'number') return `asset:${source}`;
  if (typeof source === 'object' && !Array.isArray(source) && 'uri' in source) {
    return `uri:${typeof source.uri === 'string' ? source.uri : ''}`;
  }
  return 'other';
}

/**
 * Renders an image with a safe placeholder fallback when the source is missing, empty, or corrupt.
 * Never logs image URIs or file details.
 */
export function SafeImage({
  source,
  fallbackIcon = 'image-outline',
  fallbackLabel,
  fallbackStyle,
  iconSize = 48,
  style,
  accessibilityLabel,
  ...rest
}: SafeImageProps) {
  const key = sourceKeyOf(source);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const usable = isUsableSource(source);
  if (!usable || failedKey === key) {
    return (
      <View
        style={[styles.fallback, fallbackStyle]}
        accessibilityRole={accessibilityLabel ? 'image' : undefined}
        accessibilityLabel={accessibilityLabel ?? fallbackLabel}
      >
        <Ionicons name={fallbackIcon} size={iconSize} color={Colors.primary} />
        {fallbackLabel ? <Text style={styles.fallbackText}>{fallbackLabel}</Text> : null}
      </View>
    );
  }

  return (
    <Image
      {...rest}
      source={source}
      style={style}
      accessibilityLabel={accessibilityLabel}
      onError={() => {
        if (__DEV__) console.warn('[safe-image] image failed to render');
        setFailedKey(key);
      }}
    />
  );
}

const styles = StyleSheet.create({
  fallback: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: '#F4F1FC',
  },
  fallbackText: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
  },
});
