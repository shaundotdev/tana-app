import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { type AlertTarget, AlertSheet } from '@/components/alert-sheet';
import { DepartureHeader, DepartureRow, upcomingDepartures } from '@/components/departure-card';
import { Icon } from '@/components/icon';
import { RouteMap } from '@/components/route-map';
import { Card, Notice, SourceLegend } from '@/components/ui';
import { Radius, Space, Type, UI } from '@/constants/tana';
import { useAlerts } from '@/hooks/use-alerts';
import { useLiveVehicles } from '@/hooks/use-live-vehicles';
import { useNow } from '@/hooks/use-now';
import { useRoutes } from '@/hooks/use-routes';
import { useStopDepartures } from '@/hooks/use-stop-departures';
import { pastel } from '@/lib/color';

// Day 9 adds the "Notify me" alert here.
export default function StopScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const now = useNow(1000);
  const { status, data, updatedAt, offline, message, reload } = useStopDepartures(id);
  const alerts = useAlerts();
  const [alertTarget, setAlertTarget] = useState<AlertTarget | null>(null);
  const alertTrips = useMemo(() => new Set(alerts.filter((a) => a.stopId === id).map((a) => a.tripId)), [alerts, id]);
  const { routes } = useRoutes();

  const serving = useMemo(() => routes.filter((r) => r.stops.some((s) => s.stop_id === id)), [routes, id]);
  const servingIds = useMemo(() => serving.map((r) => r.id), [serving]);
  const { vehicles } = useLiveVehicles(servingIds);

  const stop = data?.stop ?? serving.flatMap((r) => r.stops).find((s) => s.stop_id === id);
  const lat = stop?.lat;
  const lon = stop?.lon;
  const region = useMemo(
    () =>
      lat === undefined || lon === undefined
        ? undefined
        : { latitude: lat, longitude: lon, latitudeDelta: 0.035, longitudeDelta: 0.035 },
    [lat, lon],
  );

  const upcoming = upcomingDepartures(data?.departures ?? [], now);

  return (
    <>
      <Stack.Screen options={{ title: stop?.name ?? 'Stop' }} />
      <ScrollView
        style={styles.screen}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={status === 'loading' && data !== null} onRefresh={reload} />}>
        <View style={styles.mapBox}>
          <RouteMap routes={serving} vehicles={vehicles} initialRegion={region} />
        </View>

        {serving.length > 0 && (
          <View style={styles.chips}>
            {serving.map((r) => (
              <Pressable
                key={r.id}
                style={({ pressed }) => [styles.chip, { backgroundColor: pastel(r.color) }, pressed && { opacity: 0.6 }]}
                onPress={() => router.push({ pathname: '/route/[id]', params: { id: r.id } })}
                accessibilityRole="button">
                <Icon name="bus" size={13} color={r.color} />
                <Text style={[styles.chipText, { color: r.color }]}>{r.name}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {offline && (
          <Notice icon="offline" tone="sky">
            You&apos;re offline, so these are timetable times. Live buses come back when you reconnect.
          </Notice>
        )}

        {status === 'error' && (
          <Notice icon="warning" tone="rose" onPress={() => reload()} action="Tap to retry">
            {message ?? 'Something went wrong.'}
          </Notice>
        )}

        <Card style={styles.card}>
          <View style={styles.cardTitle}>
            <Text style={Type.heading}>Buses arriving here</Text>
            <Text style={Type.caption}>Tap the bell to be notified before a bus arrives</Text>
          </View>
          {status === 'loading' && data === null && <ActivityIndicator color={UI.primaryInk} />}
          {data && upcoming.length === 0 && <Text style={Type.subhead}>No more buses today.</Text>}
          {upcoming.length > 0 && <DepartureHeader />}
          {upcoming.map(({ d, ms }) => (
            <DepartureRow
              key={`${d.trip_id}-${d.source}`}
              d={d}
              ms={ms}
              alertOn={alertTrips.has(d.trip_id)}
              onAlert={(dep) => stop && setAlertTarget({ departure: dep, stop: { id, name: stop.name } })}
            />
          ))}
        </Card>

        <SourceLegend updatedSecondsAgo={updatedAt ? Math.max(0, Math.round((now - updatedAt) / 1000)) : null} />
      </ScrollView>
      <AlertSheet target={alertTarget} onClose={() => setAlertTarget(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: UI.background },
  container: { paddingHorizontal: Space.xl, paddingTop: Space.sm, paddingBottom: Space.xxl * 2, gap: Space.xl },
  mapBox: { height: 220, borderRadius: Radius.card, overflow: 'hidden' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  card: { gap: Space.lg },
  cardTitle: { gap: Space.xs, marginBottom: Space.xs },
});
