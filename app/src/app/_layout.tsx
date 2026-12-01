import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { AlertWatcher } from '@/components/alert-watcher';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { UI } from '@/constants/tana';
import { configureNotifications } from '@/lib/alerts';

SplashScreen.preventAutoHideAsync();
configureNotifications();

// One light theme: white screens and headers, black text, no hard borders.
const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: UI.background,
    card: UI.background,
    text: UI.text,
    border: 'transparent',
    primary: UI.primaryInk,
  },
};

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="dark" />
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(rider)" />
        <Stack.Screen name="(driver)" />
      </Stack>
      {/* Follows "Notify me" alerts on every screen while the app is open. */}
      <AlertWatcher />
    </ThemeProvider>
  );
}
