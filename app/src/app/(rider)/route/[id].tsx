import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { RouteMap } from '@/components/route-map';
import { Card, Notice, RouteGlyph, Segmented, SourceBadge } from '@/components/ui';
import { Radius, Space, Type, UI } from '@/constants/tana';
import { useLiveVehicles } from '@/hooks/use-live-vehicles';
import { useNow } from '@/hooks/use-now';
import { useRoute } from '@/hooks/use-route';
import type { RouteDetail, RouteStop, Vehicle } from '@/lib/api';
import { pastel, soft } from '@/lib/color';
import { type Direction, headsign, nextLiveArrival, stopsInDirection } from '@/lib/eta';

/** "Now" or "in 4 min": when the next bus reaches the stop. */
function formatEta(seconds: number) {
  return seconds < 60 ? 'Now' : `in ${Math.ceil(seconds / 60)} min`;
}

/** Route detail: the line with its live buses, then every stop in order with the next live arrival. */
export default function RouteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, route, reload, ...rest } = useRoute(id);
  const routeIds = useMemo(() => (route ? [route.id] : []), [route]);
  const routes = useMemo(() => (route ? [route] : []), [route]);
  const { vehicles } = useLiveVehicles(routeIds);
  const [direction, setDirection] = useState<Direction>('outbound');
  const now = useNow(5000);

  const busCount = vehicles.filter((v) => v.direction === direction).length;

  return (
    <>
      <Stack.Screen options={{ title: route?.name ?? 'Route' }} />
      <ScrollView
        style={styles.screen}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.container}>
        {!route && status === 'loading' && <ActivityIndicator color={UI.primaryInk} style={styles.loading} />}
        {status === 'error' && (
          <Notice icon="warning" tone="rose" onPress={reload} action="Tap to retry">
            {'message' in rest ? rest.message : 'Something went wrong.'}
          </Notice>
        )}

        {route && (
          <>
            <View style={styles.mapBox}>
              <RouteMap
                routes={routes}
                vehicles={vehicles}
                onStopPress={(stopId) => router.push({ pathname: '/stop/[id]', params: { id: stopId } })}
              />
            </View>

            <View style={styles.summary}>
              <RouteGlyph color={route.color} size={48} />
              <View style={styles.summaryText}>
                <Text style={Type.title}>{route.name}</Text>
                <View style={styles.facts}>
                  <Fact
                    icon="live"
                    color={vehicles.length ? UI.mintInk : UI.textTertiary}
                    text={String(vehicles.length)}
                    label={`${vehicles.length} buses live`}
                  />
                  <Fact icon="repeat" text={`${route.timetable.headway_min} min`} label="Bus frequency" />
                  <Fact
                    icon="scheduled"
                    text={`${route.timetable.first_departure}–${route.timetable.last_departure}`}
                    label="Service hours"
                  />
                </View>
              </View>
            </View>

            <Segmented
              value={direction}
              onChange={setDirection}
              options={[
                { value: 'outbound', label: headsign(route, 'outbound') ?? 'Outbound' },
                { value: 'inbound', label: headsign(route, 'inbound') ?? 'Inbound' },
              ]}
            />

            <Card style={styles.timeline}>
              <View style={styles.columns} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Text style={styles.columnLabel}>Stops in order</Text>
                <Text style={styles.columnLabel}>Next bus arrives</Text>
              </View>
              {stopsInDirection(route, direction).map((stop, i, all) => (
                <StopRow
                  key={stop.stop_id}
                  route={route}
                  stop={stop}
                  direction={direction}
                  vehicles={vehicles}
                  now={now}
                  first={i === 0}
                  last={i === all.length - 1}
                />
              ))}
            </Card>

            <Text style={[Type.micro, styles.footnote]}>
              {busCount === 0
                ? `No live buses heading to ${headsign(route, direction)} right now. `
                : 'Live estimates from bus positions. '}
              Tap a stop for its timetable.
            </Text>
          </>
        )}
      </ScrollView>
    </>
  );
}

function Fact({ icon, text, label, color = UI.textSecondary }: { icon: IconName; text: string; label: string; color?: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${text}`}>
      <Icon name={icon} size={13} color={color} />
      <Text style={[Type.caption, { color }]}>{text}</Text>
    </View>
  );
}

function StopRow({
  route,
  stop,
  direction,
  vehicles,
  now,
  first,
  last,
}: {
  route: RouteDetail;
  stop: RouteStop;
  direction: Direction;
  vehicles: Vehicle[];
  now: number;
  first: boolean;
  last: boolean;
}) {
  const arrival = nextLiveArrival(route, vehicles, stop, direction, now);
  // A bus whose next stop is this one is drawn on the line just above it.
  const approaching = vehicles.some(
    (v) => v.route_id === route.id && v.direction === direction && v.next_stop_id === stop.stop_id && !v.off_route,
  );
  const rail = pastel(route.color);
  const idle = first ? 'Starts here' : 'No bus yet';

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      onPress={() => router.push({ pathname: '/stop/[id]', params: { id: stop.stop_id } })}
      accessibilityRole="button"
      accessibilityLabel={`${stop.name}${approaching ? ', bus approaching' : ''}, ${arrival ? `next bus arrives ${formatEta(arrival.seconds)}` : idle}`}>
      <View style={styles.rail}>
        <View style={[styles.railLine, { backgroundColor: first ? 'transparent' : rail }]} />
        <View style={[styles.node, { borderColor: soft(route.color) }]} />
        <View style={[styles.railLine, { backgroundColor: last ? 'transparent' : rail }]} />
        {approaching && (
          <View style={[styles.bus, { backgroundColor: route.color }]}>
            <Icon name="bus" size={11} color="#FFFFFF" />
          </View>
        )}
      </View>
      <Text style={[Type.body, styles.stopName, !(first || last) && { fontWeight: '400' }]} numberOfLines={1}>
        {stop.name}
      </Text>
      {arrival ? (
        <View style={styles.rowEnd}>
          <Text style={styles.eta}>{formatEta(arrival.seconds)}</Text>
          <SourceBadge live size="sm" />
        </View>
      ) : (
        <Text style={Type.micro}>{idle}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: UI.background },
  container: { paddingHorizontal: Space.xl, paddingTop: Space.sm, paddingBottom: Space.xxl * 2, gap: Space.xl },
  loading: { marginTop: 48 },
  mapBox: { height: 240, borderRadius: Radius.card, overflow: 'hidden' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: Space.lg },
  summaryText: { flex: 1, gap: Space.sm },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Space.lg, rowGap: Space.xs },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  timeline: { paddingTop: Space.lg, paddingBottom: Space.md },
  columns: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: Space.sm,
    marginBottom: Space.xs,
    borderBottomWidth: 1,
    borderBottomColor: UI.hairline,
  },
  columnLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase', color: UI.textTertiary },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space.lg, minHeight: 60 },
  rail: { width: 24, alignSelf: 'stretch', alignItems: 'center' },
  railLine: { width: 4, flex: 1, borderRadius: 2 },
  node: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, backgroundColor: UI.surface },
  bus: {
    position: 'absolute',
    top: -11, // straddles the row boundary: on the line between the previous stop and this one
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopName: { flex: 1 },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: Space.sm },
  eta: { fontSize: 17, fontWeight: '600', color: UI.text, fontVariant: ['tabular-nums'] },
  footnote: { textAlign: 'center', paddingHorizontal: Space.lg },
});
