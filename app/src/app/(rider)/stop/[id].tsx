import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

// Day 7/9: stop detail — departures, live vs scheduled, "Notify me" alert.
export default function StopDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={{ flex: 1, padding: 24 }}>
      <Text>Stop {id}</Text>
    </View>
  );
}
