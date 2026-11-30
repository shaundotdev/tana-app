import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Callout, Marker, Polyline, type Region } from 'react-native-maps';

import { TanaColors } from '@/constants/tana';
import type { RouteDetail } from '@/lib/api';

type Props = {
  routes: RouteDetail[];
  onStopPress?: (stopId: string) => void;
};

// Greater Gaborone, used until routes load.
const GABORONE: Region = { latitude: -24.63, longitude: 25.91, latitudeDelta: 0.22, longitudeDelta: 0.22 };

type MapStop = { id: string; name: string; lat: number; lon: number; colors: string[]; routeNames: string[] };

/** Both routes as coloured lines, with one marker per stop (shared stops drawn once). */
export function RouteMap({ routes, onStopPress }: Props) {
  const stops = useMemo(() => uniqueStops(routes), [routes]);
  const region = useMemo(() => regionFor(routes), [routes]);

  return (
    // Uncontrolled map; remounts once when routes arrive so it opens framed on them, then the user can pan freely.
    <MapView
      key={region ? 'fitted' : 'default'}
      style={StyleSheet.absoluteFill}
      initialRegion={region ?? GABORONE}
      showsUserLocation>
      {routes.map((r) => (
        <Polyline
          key={r.id}
          coordinates={r.geometry.coordinates.map(([longitude, latitude]) => ({ latitude, longitude }))}
          strokeColor={r.color}
          strokeWidth={5}
        />
      ))}
      {stops.map((s) => (
        <Marker
          key={s.id}
          coordinate={{ latitude: s.lat, longitude: s.lon }}
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}
          onCalloutPress={() => onStopPress?.(s.id)}>
          <View style={[styles.dot, { borderColor: s.colors.length > 1 ? TanaColors.interchange : s.colors[0] }]} />
          <Callout tooltip={false}>
            <View style={styles.callout}>
              <Text style={styles.calloutTitle}>{s.name}</Text>
              <Text style={styles.calloutSub}>{s.routeNames.join(' · ')}</Text>
              {onStopPress && <Text style={styles.calloutLink}>Departures ›</Text>}
            </View>
          </Callout>
        </Marker>
      ))}
    </MapView>
  );
}

function uniqueStops(routes: RouteDetail[]): MapStop[] {
  const byId = new Map<string, MapStop>();
  for (const r of routes) {
    for (const s of r.stops) {
      const existing = byId.get(s.stop_id);
      if (existing) {
        existing.colors.push(r.color);
        existing.routeNames.push(r.name);
      } else {
        byId.set(s.stop_id, { id: s.stop_id, name: s.name, lat: s.lat, lon: s.lon, colors: [r.color], routeNames: [r.name] });
      }
    }
  }
  return [...byId.values()];
}

function regionFor(routes: RouteDetail[]): Region | undefined {
  const coords = routes.flatMap((r) => r.geometry.coordinates);
  if (coords.length === 0) return undefined;
  const lons = coords.map(([lon]) => lon);
  const lats = coords.map(([, lat]) => lat);
  const [minLon, maxLon, minLat, maxLat] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
  const pad = 1.25; // breathing room around the routes
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLon + maxLon) / 2,
    latitudeDelta: (maxLat - minLat) * pad,
    longitudeDelta: (maxLon - minLon) * pad,
  };
}

const styles = StyleSheet.create({
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 4, backgroundColor: '#FFFFFF' },
  callout: { minWidth: 160, padding: 4 },
  calloutTitle: { fontSize: 15, fontWeight: '700' },
  calloutSub: { fontSize: 12, color: '#5B6B64', marginTop: 2 },
  calloutLink: { fontSize: 13, color: TanaColors.primary, fontWeight: '600', marginTop: 6 },
});
