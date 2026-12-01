import { useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Radius, Space, UI } from '@/constants/tana';

/**
 * A button that only fires after being held for `holdMs`, with a fill showing progress.
 * Letting go early cancels it. For actions that shouldn't happen by a stray tap.
 */
export function HoldButton({
  label,
  icon,
  holdMs = 3000,
  disabled = false,
  onConfirm,
}: {
  label: string;
  icon?: IconName;
  holdMs?: number;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const [progress] = useState(() => new Animated.Value(0));

  const begin = () => {
    Animated.timing(progress, { toValue: 1, duration: holdMs, easing: Easing.linear, useNativeDriver: false }).start(
      ({ finished }) => finished && onConfirm(),
    );
  };
  const cancel = () => {
    progress.stopAnimation((v) => {
      if (v < 1) Animated.timing(progress, { toValue: 0, duration: 200, useNativeDriver: false }).start();
    });
  };

  return (
    <Pressable
      onPressIn={disabled ? undefined : begin}
      onPressOut={disabled ? undefined : cancel}
      style={[styles.button, disabled && { opacity: 0.45 }]}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityHint={`Press and hold for ${Math.round(holdMs / 1000)} seconds to confirm`}
      // Screen readers can't hold; a double-tap action confirms instead.
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => !disabled && onConfirm()}>
      <Animated.View
        style={[styles.fill, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
      />
      <View style={styles.content}>
        {icon && <Icon name={icon} size={18} color={UI.roseInk} />}
        <Text style={styles.text}>{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: Radius.pill, backgroundColor: UI.rose, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#F6C5C2' },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    paddingVertical: 16,
  },
  text: { fontSize: 16, fontWeight: '600', color: UI.roseInk },
});
