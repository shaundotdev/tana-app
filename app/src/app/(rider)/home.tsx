import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { TanaColors } from '@/constants/tana';

// Day 6: nearby stops from GPS + departure cards with live countdowns.
export default function RiderHome() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Next bus · Bese e e latelang</Text>
      <Text style={styles.note}>Concept app — not affiliated with TANA. Positions and timetable are simulated.</Text>
      <Link href="/map" style={styles.link}>Open live map</Link>
      <Link href="/driver" style={styles.link}>Switch to driver mode</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 16 },
  title: { fontSize: 24, fontWeight: '700', color: TanaColors.primary },
  note: { fontSize: 13, opacity: 0.7 },
  link: { fontSize: 16, color: TanaColors.primary, textDecorationLine: 'underline' },
});
