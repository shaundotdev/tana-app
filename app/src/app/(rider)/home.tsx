import { Link } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ModeSwitch } from '@/components/mode-switch';
import { TanaColors } from '@/constants/tana';

// Day 6: nearby stops from GPS + departure cards with live countdowns.
export default function RiderHome() {
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.container}>
      <ModeSwitch current="rider" />
      <View>
        <Text style={styles.title}>Next bus</Text>
        <Text style={styles.subtitle}>Bese e e latelang</Text>
      </View>
      <Link href="/map" style={styles.button}>
        Open live map
      </Link>
      <Text style={styles.note}>
        Concept app — not affiliated with TANA or the Government of Botswana. Bus positions and the timetable are
        simulated.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 20 },
  title: { fontSize: 28, fontWeight: '700', color: TanaColors.primary },
  subtitle: { fontSize: 15, color: '#5B6B64' },
  button: {
    backgroundColor: TanaColors.primary,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    overflow: 'hidden',
  },
  note: { fontSize: 12, color: '#7A8A83' },
});
