import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ModeSwitch } from '@/components/mode-switch';
import { TanaColors } from '@/constants/tana';

// Day 8: pick a route, Start/End trip, send expo-location GPS every 5 s, status light.
export default function DriverHome() {
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.container}>
      <ModeSwitch current="driver" />
      <View>
        <Text style={styles.title}>Driver mode</Text>
        <Text style={styles.subtitle}>Share your bus location with riders.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 20 },
  title: { fontSize: 28, fontWeight: '700', color: TanaColors.primary },
  subtitle: { fontSize: 15, color: '#5B6B64' },
});
