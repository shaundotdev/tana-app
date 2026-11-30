import { Stack } from 'expo-router';

export default function RiderLayout() {
  return (
    <Stack>
      <Stack.Screen name="home" options={{ title: 'Next bus' }} />
      <Stack.Screen name="map" options={{ title: 'Live map' }} />
      <Stack.Screen name="route/[id]" options={{ title: 'Route' }} />
      <Stack.Screen name="stop/[id]" options={{ title: 'Stop' }} />
    </Stack>
  );
}
