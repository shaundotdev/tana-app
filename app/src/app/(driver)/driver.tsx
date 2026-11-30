import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { TanaColors } from '@/constants/tana';

// Day 8: pick a route, Start/End trip, send expo-location GPS every 5 s, status light.
export default function DriverHome() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Driver mode</Text>
      <Link href="/home" style={styles.link}>Back to rider mode</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 16 },
  title: { fontSize: 24, fontWeight: '700', color: TanaColors.primary },
  link: { fontSize: 16, color: TanaColors.primary, textDecorationLine: 'underline' },
});
