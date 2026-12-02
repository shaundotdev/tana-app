import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Card, RouteGlyph, SourceBadge } from '@/components/ui';
import { Space, Type, UI } from '@/constants/tana';
import type { Board } from '@/hooks/use-nearby-departures';
import type { Departure } from '@/lib/api';

/** Buses that left more than a minute ago drop off the card until the next refresh replaces them. */
const GONE_AFTER_MS = -60_000;

export function formatDistance(m: number) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
}

/**
 * When the bus reaches this stop: "Now", "in 4 min", or "at 06:14" an hour or more ahead.
 * Never "4:12", which reads like a clock time. The API sends Gaborone local time (+02:00),
 * so HH:MM is read straight from the ISO string.
 */
export function arrivalText(ms: number, iso: string): { prefix: string; value: string; spoken: string } {
  if (ms < 60_000) return { prefix: '', value: 'Now', spoken: 'arriving now' };
  if (ms < 3_600_000) {
    const min = Math.ceil(ms / 60_000);
    return { prefix: 'in', value: `${min} min`, spoken: `arrives in ${min} minute${min === 1 ? '' : 's'}` };
  }
  const at = iso.slice(11, 16);
  return { prefix: 'at', value: at, spoken: `arrives at ${at}` };
}

export function upcomingDepartures(departures: Departure[], now: number) {
  return departures.map((d) => ({ d, ms: Date.parse(d.time) - now })).filter(({ ms }) => ms > GONE_AFTER_MS);
}

/** Column labels so it's clear the times are arrivals at this stop. */
export function DepartureHeader() {
  return (
    <View style={styles.columns} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Text style={styles.columnLabel}>Bus to</Text>
      <Text style={styles.columnLabel}>Arrives here</Text>
    </View>
  );
}

type AlertProps = {
  /** Opens the "Notify me" sheet for this bus. */
  onAlert?: (d: Departure) => void;
  /** Trip IDs that already have an alert at this stop. */
  alertTrips?: Set<string>;
};

export function DepartureCard({
  board,
  now,
  nearest,
  onAlert,
  alertTrips,
}: { board: Board; now: number; nearest?: boolean } & AlertProps) {
  const { stop } = board;
  const upcoming = upcomingDepartures(board.departures, now);

  return (
    <Card style={styles.card}>
      <Pressable
        style={styles.header}
        onPress={() => router.push({ pathname: '/stop/[id]', params: { id: stop.id } })}
        accessibilityRole="button"
        accessibilityLabel={`${stop.name} stop${nearest ? ', nearest to you' : ''}. Open all departures.`}>
        <View style={styles.titleBlock}>
          <Text style={Type.heading} numberOfLines={1}>
            {stop.name}
          </Text>
          <View style={styles.meta}>
            {nearest && (
              <>
                <Icon name="location" size={12} color={UI.primaryInk} />
                <Text style={[Type.caption, { color: UI.primaryInk }]}>Nearest stop</Text>
              </>
            )}
            {stop.distance_m !== null && (
              <>
                {nearest && <Text style={Type.caption}>·</Text>}
                <Icon name="walk" size={12} color={UI.textSecondary} />
                <Text style={Type.caption}>{formatDistance(stop.distance_m)} away</Text>
              </>
            )}
          </View>
        </View>
        <Icon name="chevron" size={14} color={UI.textTertiary} />
      </Pressable>

      {upcoming.length === 0 ? (
        <Text style={Type.subhead}>No more buses today.</Text>
      ) : (
        <View style={styles.rows}>
          <DepartureHeader />
          {upcoming.map(({ d, ms }) => (
            <DepartureRow
              key={`${d.trip_id}-${d.source}`}
              d={d}
              ms={ms}
              onAlert={onAlert}
              alertOn={alertTrips?.has(d.trip_id)}
            />
          ))}
        </View>
      )}
    </Card>
  );
}

export function DepartureRow({
  d,
  ms,
  onAlert,
  alertOn = false,
}: {
  d: Departure;
  ms: number;
  onAlert?: (d: Departure) => void;
  alertOn?: boolean;
}) {
  const live = d.source === 'live';
  const arrival = arrivalText(ms, d.time);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${d.route_name} bus to ${d.headsign}, ${arrival.spoken}, ${live ? 'live estimate' : 'scheduled time'}`}>
      <RouteGlyph color={d.route_color} size={32} />
      <View style={styles.rowMain}>
        {/* Long Setswana place names shrink slightly rather than being cut off. */}
        <Text style={Type.body} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {d.headsign}
        </Text>
        <Text style={Type.caption} numberOfLines={1}>
          {d.route_name}
        </Text>
      </View>
      <View style={styles.rowEnd}>
        <Text style={[Type.figure, !live && { color: UI.textSecondary }]}>
          {arrival.prefix ? <Text style={styles.prefix}>{arrival.prefix} </Text> : null}
          {arrival.value}
        </Text>
        <SourceBadge live={live} size="sm" />
        {onAlert && (
          <Pressable
            onPress={() => onAlert(d)}
            hitSlop={8}
            style={[styles.bell, alertOn && styles.bellOn]}
            accessibilityRole="button"
            accessibilityLabel={alertOn ? `Alert set for the bus to ${d.headsign}. Change it` : `Notify me about the bus to ${d.headsign}`}>
            <Icon name={alertOn ? 'bellOn' : 'bell'} size={14} color={alertOn ? UI.primaryInk : UI.textSecondary} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Space.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  titleBlock: { flex: 1, gap: Space.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Space.xs },
  rows: { gap: Space.lg },
  columns: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: Space.sm,
    borderBottomWidth: 1,
    borderBottomColor: UI.hairline,
  },
  columnLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase', color: UI.textTertiary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowMain: { flex: 1, gap: 2 },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bell: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: UI.hairline,
  },
  bellOn: { backgroundColor: UI.primary, borderColor: UI.primary },
  prefix: { fontSize: 13, fontWeight: '500', letterSpacing: 0, color: UI.textSecondary },
});
