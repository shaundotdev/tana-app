import { useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';

import { ThemedText } from '@/components/themed-text';

// Day 7: route detail — stops in order with live ETAs.
export default function RouteDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 24 }}>
      <ThemedText>Route {id}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Coming soon: stops and live arrival times.
      </ThemedText>
    </ScrollView>
  );
}
