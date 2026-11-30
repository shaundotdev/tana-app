import { type ComponentType, useEffect, useMemo, useRef, useState } from 'react';
import { Easing, StyleSheet, Text, View } from 'react-native';
import MapView, {
  AnimatedRegion,
  Callout,
  Marker,
  type MapMarkerProps,
  MarkerAnimated,
  Polyline,
  type Region,
} from 'react-native-maps';

import { UI } from '@/constants/tana';
import type { RouteDetail, Vehicle } from '@/lib/api';
import { soft } from '@/lib/color';
import { headsign } from '@/lib/eta';

type Props = {
  routes: RouteDetail[];
  vehicles?: Vehicle[];
  onStopPress?: (stopId: string) => void;
  /** Where the map opens. Defaults to framing all `routes`. */
  initialRegion?: Region;
};

// react-native-maps types MarkerAnimated from the class instead of its props; this is its real shape.
const AnimatedMarker = MarkerAnimated as unknown as ComponentType<
  Omit<MapMarkerProps, 'coordinate'> & { coordinate: AnimatedRegion }
>;

// Greater Gaborone, used until routes load.
const GABORONE: Region = { latitude: -24.63, longitude: 25.91, latitudeDelta: 0.22, longitudeDelta: 0.22 };

type MapStop = { id: string; name: string; lat: number; lon: number; colors: string[]; routeNames: string[] };

/** Routes as coloured lines, one marker per stop (shared stops drawn once), and live buses on top. */
export function RouteMap({ routes, vehicles = [], onStopPress, initialRegion }: Props) {
  const stops = useMemo(() => uniqueStops(routes), [routes]);
  const fitted = useMemo(() => initialRegion ?? regionFor(routes), [initialRegion, routes]);
  const routeById = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);

  return (
    // Uncontrolled map: it remounts only when its starting view changes (e.g. routes arrive),
    // so it opens framed on them and then the user can pan freely.
    <MapView
      key={fitted ? `${fitted.latitude.toFixed(4)},${fitted.longitude.toFixed(4)}` : 'default'}
      style={StyleSheet.absoluteFill}
      initialRegion={fitted ?? GABORONE}
      userInterfaceStyle="light"
      showsUserLocation>
      {routes.map((r) => (
        <Polyline
          key={r.id}
          coordinates={r.geometry.coordinates.map(([longitude, latitude]) => ({ latitude, longitude }))}
          strokeColor={soft(r.color)}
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
          <View style={[styles.dot, { borderColor: s.colors.length > 1 ? UI.text : soft(s.colors[0]) }]} />
          <Callout tooltip={false}>
            <View style={styles.callout}>
              <Text style={styles.calloutTitle}>{s.name}</Text>
              <Text style={styles.calloutSub}>{s.routeNames.join(' · ')}</Text>
              {onStopPress && <Text style={styles.calloutLink}>Departures ›</Text>}
            </View>
          </Callout>
        </Marker>
      ))}
      {vehicles.map((v) => {
        const route = routeById.get(v.route_id);
        return route ? <BusMarker key={v.vehicle_id} vehicle={v} route={route} /> : null;
      })}
    </MapView>
  );
}

/**
 * A bus that glides to each new position over the time since its previous report (3 s from the
 * simulator, 5 s from a driver's phone), so it moves continuously instead of jumping.
 */
function BusMarker({ vehicle: v, route }: { vehicle: Vehicle; route: RouteDetail }) {
  const [coordinate] = useState(
    () => new AnimatedRegion({ latitude: v.lat, longitude: v.lon, latitudeDelta: 0, longitudeDelta: 0 }),
  );
  const lastReport = useRef(0);
  // Android snapshots custom marker views; let it redraw briefly after mount so the bus isn't blank.
  const [tracks, setTracks] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setTracks(false), 500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const now = Date.now();
    const duration = lastReport.current === 0 ? 0 : Math.min(Math.max(now - lastReport.current, 300), 6000);
    lastReport.current = now;
    const config = {
      latitude: v.lat,
      longitude: v.lon,
      latitudeDelta: 0,
      longitudeDelta: 0,
      duration,
      easing: Easing.linear,
      useNativeDriver: false,
    };
    coordinate.timing(config as Parameters<AnimatedRegion['timing']>[0]).start();
  }, [coordinate, v.lat, v.lon]);

  const next = route.stops.find((s) => s.stop_id === v.next_stop_id);
  const nextText = next
    ? `Next: ${next.name}${v.next_stop_eta_s !== null ? ` · ${Math.max(1, Math.round(v.next_stop_eta_s / 60))} min` : ''}`
    : 'Arriving at the terminus';
  const speedText = v.speed_kmh !== null ? ` · ${Math.round(v.speed_kmh)} km/h` : '';

  return (
    <AnimatedMarker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={tracks}
      zIndex={10}
      title={`Bus to ${headsign(route, v.direction)}`}
      description={`${nextText}${speedText}`}>
      <View style={[styles.bus, { backgroundColor: route.color }]}>
        <View style={styles.busWindow} />
      </View>
    </AnimatedMarker>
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
  // Buses are the inverse of stops: filled in the route colour with a white rim, and bigger.
  bus: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  busWindow: { width: 10, height: 6, borderRadius: 2, backgroundColor: '#FFFFFF' },
  callout: { minWidth: 160, padding: 4 },
  calloutTitle: { fontSize: 15, fontWeight: '600', color: UI.text },
  calloutSub: { fontSize: 12, color: UI.textSecondary, marginTop: 2 },
  calloutLink: { fontSize: 13, color: UI.primaryInk, fontWeight: '600', marginTop: 6 },
});
