import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import { Animated, Image, StyleSheet } from 'react-native';

import { UI } from '@/constants/tana';

/**
 * Takes over from the native splash with an identical white screen and icon, then fades out,
 * so the app appears smoothly instead of popping in.
 */
export function SplashOverlay() {
  const [opacity] = useState(() => new Animated.Value(1));
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  const fade = () => {
    SplashScreen.hideAsync()
      .catch(() => {})
      .finally(() => {
        Animated.timing(opacity, { toValue: 0, duration: 280, delay: 150, useNativeDriver: true }).start(() =>
          setVisible(false),
        );
      });
  };

  return (
    <Animated.View pointerEvents="none" onLayout={fade} style={[styles.overlay, { opacity }]}>
      <Image source={require('@/assets/images/splash-icon.png')} style={styles.icon} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: UI.background,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  icon: { width: 120, height: 120 },
});
