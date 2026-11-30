import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TanaColors } from '@/constants/tana';
import type { Board } from '@/hooks/use-nearby-departures';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import type { Departure } from '@/lib/api';

/** Buses that left more than a minute ago drop off the card until the next refresh replaces them. */
const GONE_AFTER_MS = -60_000;

export function formatDistance(m: number) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
}

/**
 * "Due" under 30 s, a ticking m:ss under 10 min, whole minutes under an hour, then the clock time.
 * The API sends Gaborone local time (+02:00), so HH:MM is read straight from the ISO string.
 */
function formatCountdown(ms: number, iso: string) {
  if (ms < 30_000) return 'Due';
  const totalS = Math.round(ms / 1000);
  if (totalS < 600) return `${Math.floor(totalS / 60)}:${String(totalS % 60).padStart(2, '0')}`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)} min`;
  return iso.slice(11, 16);
}

function spokenCountdown(ms: number, iso: string) {
  if (ms < 30_000) return 'due now';
  if (ms >= 3_600_000) return `at ${iso.slice(11, 16)}`;
  const min = Math.max(1, Math.round(ms / 60_000));
  return `in ${min} minute${min === 1 ? '' : 's'}`;
}

export function DepartureCard({ board, now, highlight }: { board: Board; now: number; highlight?: boolean }) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const { stop } = board;
  const upcoming = board.departures
    .map((d) => ({ d, ms: Date.parse(d.time) - now }))
    .filter(({ ms }) => ms > GONE_AFTER_MS);

  return (
    <View
      style={[
        styles.card,
        // White cards on the light grey screen; raised grey cards on black.
        { backgroundColor: scheme === 'dark' ? theme.backgroundElement : '#FFFFFF' },
        highlight && { borderColor: TanaColors.primary, borderWidth: 2 },
      ]}>
      <Pressable
        style={styles.header}
        onPress={() => router.push({ pathname: '/stop/[id]', params: { id: stop.id } })}
        accessibilityRole="button"
        accessibilityLabel={`${stop.name} stop details`}>
        <Text style={[styles.stopName, { color: theme.text }]} numberOfLines={1}>
          {stop.name}
        </Text>
        {stop.distance_m !== null && (
          <Text style={[styles.distance, { color: theme.textSecondary }]}>{formatDistance(stop.distance_m)}</Text>
        )}
        <Text style={[styles.chevron, { color: theme.textSecondary }]}>›</Text>
      </Pressable>

      {upcoming.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textSecondary }]}>No more buses today.</Text>
      ) : (
        upcoming.map(({ d, ms }) => <DepartureRow key={`${d.trip_id}-${d.source}`} d={d} ms={ms} />)
      )}
    </View>
  );
}

function DepartureRow({ d, ms }: { d: Departure; ms: number }) {
  const theme = useTheme();
  const live = d.source === 'live';
  return (
    <View
      style={[styles.row, { borderTopColor: theme.backgroundSelected }]}
      accessible
      accessibilityLabel={`${d.route_name} to ${d.headsign}, ${spokenCountdown(ms, d.time)}, ${live ? 'live' : 'scheduled'}`}>
      <View style={[styles.routeBar, { backgroundColor: d.route_color }]} />
      <View style={styles.rowMain}>
        <Text style={[styles.headsign, { color: theme.text }]} numberOfLines={1}>
          to {d.headsign}
        </Text>
        <Text style={[styles.routeName, { color: theme.textSecondary }]} numberOfLines={1}>
          {d.route_name}
        </Text>
      </View>
      <View style={styles.rowEnd}>
        <Text style={[styles.countdown, { color: theme.text }]}>{formatCountdown(ms, d.time)}</Text>
        <View style={styles.badge}>
          <View style={[styles.dot, { backgroundColor: live ? TanaColors.live : TanaColors.scheduled }]} />
          <Text style={[styles.badgeText, { color: live ? TanaColors.live : theme.textSecondary }]}>
            {live ? 'Live' : 'Scheduled'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, paddingHorizontal: 14, paddingBottom: 4, borderWidth: 2, borderColor: 'transparent' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  stopName: { flex: 1, fontSize: 17, fontWeight: '700' },
  distance: { fontSize: 13 },
  chevron: { fontSize: 22, marginTop: -2 },
  empty: { fontSize: 14, paddingBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  routeBar: { width: 5, alignSelf: 'stretch', borderRadius: 3 },
  rowMain: { flex: 1 },
  headsign: { fontSize: 15, fontWeight: '600' },
  routeName: { fontSize: 12, marginTop: 1 },
  rowEnd: { alignItems: 'flex-end' },
  countdown: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  badgeText: { fontSize: 11, fontWeight: '600' },
});
