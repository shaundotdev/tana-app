import { router } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RouteMap } from '@/components/route-map';
import { TanaColors } from '@/constants/tana';
import { useRoutes } from '@/hooks/use-routes';

const IOS_NAV_BAR = 54;

export default function MapScreen() {
  const { status, routes, reload, ...rest } = useRoutes();
  const insets = useSafeAreaInsets();
  // iOS draws the see-through nav bar over the map; Android lays the map out below its bar.
  const bannerTop = { top: Platform.OS === 'ios' ? insets.top + IOS_NAV_BAR + 12 : 12 };

  return (
    <View style={styles.container}>
      <RouteMap routes={routes} onStopPress={(id) => router.push({ pathname: '/stop/[id]', params: { id } })} />

      {status === 'loading' && routes.length === 0 && (
        <View style={[styles.banner, bannerTop]}>
          <ActivityIndicator color={TanaColors.primary} />
          <Text style={styles.bannerText}>Loading routes…</Text>
        </View>
      )}
      {status === 'error' && (
        <Pressable style={[styles.banner, styles.error, bannerTop]} onPress={reload}>
          <Text style={styles.bannerText}>{'message' in rest ? rest.message : 'Something went wrong.'}</Text>
          <Text style={styles.retry}>Tap to retry</Text>
        </Pressable>
      )}

      {routes.length > 0 && (
        <View style={[styles.legend, { paddingBottom: 12 + insets.bottom }]}>
          {routes.map((r) => (
            <Pressable
              key={r.id}
              style={styles.legendRow}
              onPress={() => router.push({ pathname: '/route/[id]', params: { id: r.id } })}>
              <View style={[styles.swatch, { backgroundColor: r.color }]} />
              <Text style={styles.legendText}>{r.name}</Text>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
          <Text style={styles.note}>Concept app · simulated buses · sample timetable</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  banner: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  error: { backgroundColor: '#FDECEC', flexDirection: 'column', gap: 2, marginHorizontal: 16 },
  bannerText: { fontSize: 14, color: '#1F2A26' },
  retry: { fontSize: 13, fontWeight: '600', color: '#B42318' },
  legend: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 8,
    paddingHorizontal: 16,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -2 },
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12 },
  swatch: { width: 28, height: 6, borderRadius: 3 },
  legendText: { flex: 1, fontSize: 15, fontWeight: '600', color: '#1F2A26' },
  chevron: { fontSize: 22, color: '#9AA8A2' },
  note: { fontSize: 11, color: '#7A8A83', textAlign: 'center', marginTop: 4 },
});
