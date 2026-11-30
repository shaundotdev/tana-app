import { StyleSheet, Text, View } from 'react-native';
import type { Region } from 'react-native-maps';

import type { RouteDetail, Vehicle } from '@/lib/api';

type Props = {
  routes: RouteDetail[];
  vehicles?: Vehicle[];
  onStopPress?: (stopId: string) => void;
  initialRegion?: Region;
};

/** react-native-maps has no web support; the map is a phone feature for this prototype. */
export function RouteMap({ routes, vehicles = [] }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>The live map runs on iOS and Android.</Text>
      <Text style={styles.sub}>
        Open the app in Expo Go to see {routes.length || 'the'} route{routes.length === 1 ? '' : 's'}
        {vehicles.length > 0 ? ` and ${vehicles.length} live bus${vehicles.length === 1 ? '' : 'es'}` : ''}.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#F4F5F7',
  },
  title: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  sub: { fontSize: 14, opacity: 0.7, marginTop: 6, textAlign: 'center' },
});
