import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ModeSwitch } from '@/components/mode-switch';
import { Space, Type, UI } from '@/constants/tana';

// Day 8: pick a route, Start/End trip, send expo-location GPS every 5 s, status light.
export default function DriverHome() {
  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.container}>
      <ModeSwitch current="driver" />
      <View style={styles.hero}>
        <Text style={Type.display}>Driver mode</Text>
        <Text style={Type.subhead}>Share your bus location with riders.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: UI.background },
  container: { paddingHorizontal: Space.xl, paddingTop: Space.sm, paddingBottom: Space.xxl, gap: Space.xl },
  hero: { gap: Space.xs, marginTop: Space.lg },
});
