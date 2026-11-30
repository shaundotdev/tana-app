import { Stack } from 'expo-router';

export default function DriverLayout() {
  return (
    <Stack>
      <Stack.Screen name="driver" options={{ title: 'Driver mode' }} />
    </Stack>
  );
}
