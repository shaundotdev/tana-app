import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

// Day 7: route detail — stops in order with live ETAs.
export default function RouteDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={{ flex: 1, padding: 24 }}>
      <Text>Route {id}</Text>
    </View>
  );
}
