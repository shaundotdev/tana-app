import { router } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { RouteMap } from '@/components/route-map';
import { RouteGlyph } from '@/components/ui';
import { Radius, Shadow, Space, Type, UI } from '@/constants/tana';
import { type LiveStatus, useLiveVehicles } from '@/hooks/use-live-vehicles';
import { useRoutes } from '@/hooks/use-routes';

const IOS_NAV_BAR = 54;

const LIVE_DOT: Record<LiveStatus, string> = {
  live: UI.mintInk,
  connecting: UI.butterInk,
  offline: UI.roseInk,
};

function liveLabel(status: LiveStatus, count: number) {
  if (status === 'connecting') return 'Connecting…';
  if (status === 'offline') return 'Offline, retrying…';
  if (count === 0) return 'No buses running';
  return `${count} bus${count === 1 ? '' : 'es'} live`;
}

export default function MapScreen() {
  const { status, routes, reload, ...rest } = useRoutes();
  const insets = useSafeAreaInsets();
  const { vehicles, status: liveStatus } = useLiveVehicles(routes.map((r) => r.id));
  // iOS draws the see-through nav bar over the map; Android lays the map out below its bar.
  const pillTop = { top: Platform.OS === 'ios' ? insets.top + IOS_NAV_BAR + Space.md : Space.md };

  return (
    <View style={styles.container}>
      <RouteMap
        routes={routes}
        vehicles={vehicles}
        onStopPress={(id) => router.push({ pathname: '/stop/[id]', params: { id } })}
      />

      {status === 'loading' && routes.length === 0 && (
        <View style={[styles.pill, pillTop]}>
          <ActivityIndicator size="small" color={UI.primaryInk} />
          <Text style={styles.pillText}>Loading routes…</Text>
        </View>
      )}
      {routes.length > 0 && status !== 'error' && (
        <View style={[styles.pill, pillTop]} accessibilityLiveRegion="polite">
          <View style={[styles.liveDot, { backgroundColor: LIVE_DOT[liveStatus] }]} />
          <Text style={styles.pillText}>{liveLabel(liveStatus, vehicles.length)}</Text>
        </View>
      )}
      {status === 'error' && (
        <Pressable style={[styles.pill, styles.errorPill, pillTop]} onPress={reload} accessibilityRole="button">
          <Icon name="warning" size={16} color={UI.roseInk} />
          <Text style={[styles.pillText, { color: UI.roseInk }]} numberOfLines={2}>
            {'message' in rest ? rest.message : 'Something went wrong.'} Tap to retry.
          </Text>
        </Pressable>
      )}

      {routes.length > 0 && (
        <View style={[styles.sheet, { paddingBottom: Space.xl + insets.bottom }]}>
          {routes.map((r) => (
            <Pressable
              key={r.id}
              style={({ pressed }) => [styles.routeRow, pressed && { opacity: 0.6 }]}
              onPress={() => router.push({ pathname: '/route/[id]', params: { id: r.id } })}
              accessibilityRole="button">
              <RouteGlyph color={r.color} size={36} />
              <Text style={[Type.body, styles.routeName]} numberOfLines={1}>
                {r.name}
              </Text>
              <Icon name="chevron" size={14} color={UI.textTertiary} />
            </Pressable>
          ))}
          <Text style={[Type.micro, styles.note]}>Concept app · simulated buses</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  pill: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    backgroundColor: UI.surface,
    paddingHorizontal: Space.lg,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    ...Shadow.float,
  },
  errorPill: { backgroundColor: UI.rose, marginHorizontal: Space.xl },
  pillText: { fontSize: 14, fontWeight: '500', color: UI.text, flexShrink: 1 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: UI.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: Space.md,
    paddingHorizontal: Space.xl,
    gap: Space.xs,
    ...Shadow.float,
  },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: Space.lg, paddingVertical: Space.md },
  routeName: { flex: 1 },
  note: { textAlign: 'center', marginTop: Space.sm },
});
