import { Link } from 'expo-router';
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DepartureCard, formatDistance } from '@/components/departure-card';
import { ModeSwitch } from '@/components/mode-switch';
import { TanaColors } from '@/constants/tana';
import { type Origin, useNearbyDepartures } from '@/hooks/use-nearby-departures';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

function originMessage(origin: Origin): string | null {
  switch (origin.kind) {
    case 'nearby':
      return null;
    case 'far':
      return `No stops within 2 km. Your nearest stop is ${formatDistance(origin.distance_m)} away.`;
    case 'no-permission':
      return 'Location is off, so this shows Main Mall. Turn it on to see the stops nearest you.';
    case 'no-location':
      return "Couldn't find your location, so this shows Main Mall.";
    case 'outside':
      return "You're outside the pilot area, so this shows Main Mall in Gaborone.";
  }
}

export default function RiderHome() {
  const theme = useTheme();
  const now = useNow(1000);
  const { status, boards, origin, updatedAt, message, reload } = useNearbyDepartures();
  const firstLoad = status === 'loading' && boards.length === 0;

  const enableLocation = () => {
    if (origin?.kind === 'no-permission' && !origin.canAsk) Linking.openSettings();
    else reload(true);
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={status === 'loading' && boards.length > 0} onRefresh={() => reload()} />
      }>
      <ModeSwitch current="rider" />
      <View>
        <Text style={styles.title}>Next bus</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>Bese e e latelang</Text>
      </View>

      {origin && originMessage(origin) && (
        <View style={[styles.notice, { backgroundColor: theme.backgroundElement }]}>
          <Text style={[styles.noticeText, { color: theme.textSecondary }]}>{originMessage(origin)}</Text>
          {origin.kind === 'no-permission' && (
            <Pressable onPress={enableLocation} accessibilityRole="button">
              <Text style={styles.noticeAction}>Use my location</Text>
            </Pressable>
          )}
        </View>
      )}

      {firstLoad && (
        <View style={styles.loading}>
          <ActivityIndicator color={TanaColors.primary} />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>Finding stops near you…</Text>
        </View>
      )}

      {status === 'error' && (
        <Pressable
          style={[styles.notice, { backgroundColor: theme.backgroundElement }]}
          onPress={() => reload()}
          accessibilityRole="button">
          <Text style={[styles.noticeText, { color: theme.text }]}>{message ?? 'Something went wrong.'}</Text>
          <Text style={styles.errorAction}>Tap to retry</Text>
        </Pressable>
      )}

      {boards.map((b, i) => (
        <DepartureCard key={b.stop.id} board={b} now={now} highlight={i === 0 && boards.length > 1} />
      ))}

      {updatedAt && (
        <Text style={[styles.updated, { color: theme.textSecondary }]}>
          Updated {Math.max(0, Math.round((now - updatedAt) / 1000))} s ago · pull down to refresh
        </Text>
      )}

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
  container: { padding: 20, gap: 16 },
  title: { fontSize: 28, fontWeight: '700', color: TanaColors.primary },
  subtitle: { fontSize: 15 },
  notice: { borderRadius: 12, padding: 12, gap: 6 },
  noticeText: { fontSize: 14 },
  noticeAction: { fontSize: 14, fontWeight: '600', color: TanaColors.primary },
  errorAction: { fontSize: 13, fontWeight: '600', color: '#B42318' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  loadingText: { fontSize: 14 },
  updated: { fontSize: 12, textAlign: 'center' },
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
