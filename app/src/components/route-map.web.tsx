import { StyleSheet, Text, View } from 'react-native';

import type { RouteDetail } from '@/lib/api';

type Props = {
  routes: RouteDetail[];
  onStopPress?: (stopId: string) => void;
};

/** react-native-maps has no web support; the map is a phone feature for this prototype. */
export function RouteMap({ routes }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>The live map runs on iOS and Android.</Text>
      <Text style={styles.sub}>Open the app in Expo Go to see {routes.length || 'the'} routes.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  sub: { fontSize: 14, opacity: 0.7, marginTop: 6, textAlign: 'center' },
});
