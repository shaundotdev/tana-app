import { useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';

import { ThemedText } from '@/components/themed-text';

// Day 7/9: stop detail — departures, live vs scheduled, "Notify me" alert.
export default function StopDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 24 }}>
      <ThemedText>Stop {id}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Coming soon: upcoming buses, live and scheduled.
      </ThemedText>
    </ScrollView>
  );
}
