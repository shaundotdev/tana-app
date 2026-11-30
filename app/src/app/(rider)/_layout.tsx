import { Stack } from 'expo-router';

import { headerOptions } from '@/constants/header';

export default function RiderLayout() {
  return (
    <Stack screenOptions={headerOptions}>
      {/* The home screen shows its own big title, so the header stays empty there. */}
      <Stack.Screen name="home" options={{ title: 'Next bus', headerTitle: '' }} />
      <Stack.Screen name="map" options={{ title: 'Live map' }} />
      <Stack.Screen name="route/[id]" options={{ title: 'Route' }} />
      <Stack.Screen name="stop/[id]" options={{ title: 'Stop' }} />
    </Stack>
  );
}
