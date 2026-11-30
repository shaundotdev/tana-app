import { Stack } from 'expo-router';

import { headerOptions } from '@/constants/header';

export default function DriverLayout() {
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="driver" options={{ title: 'Driver mode', headerTitle: '' }} />
    </Stack>
  );
}
