import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { type AlertTarget, AlertSheet } from '@/components/alert-sheet';
import { AlertsCard } from '@/components/alerts-card';
import { DepartureCard, formatDistance } from '@/components/departure-card';
import { Icon } from '@/components/icon';
import { ModeSwitch } from '@/components/mode-switch';
import { Notice, PillButton, SourceLegend } from '@/components/ui';
import { Radius, Space, Type, UI } from '@/constants/tana';
import { useAlerts } from '@/hooks/use-alerts';
import { type Origin, useNearbyDepartures } from '@/hooks/use-nearby-departures';
import { useNow } from '@/hooks/use-now';

function originMessage(origin: Origin): string | null {
  switch (origin.kind) {
    case 'nearby':
      return null;
    case 'far':
      return `No stops within 2 km. Your nearest is ${formatDistance(origin.distance_m)} away.`;
    case 'no-permission':
      return 'Location is off, so this shows Main Mall.';
    case 'no-location':
      return "Couldn't find your location, so this shows Main Mall.";
    case 'outside':
      return "You're outside the pilot area, so this shows Main Mall in Gaborone.";
  }
}

export default function RiderHome() {
  const now = useNow(1000);
  const { status, boards, origin, updatedAt, offline, message, reload } = useNearbyDepartures();
  const alerts = useAlerts();
  const [alertTarget, setAlertTarget] = useState<AlertTarget | null>(null);
  const alertTripsByStop = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const a of alerts) m.set(a.stopId, (m.get(a.stopId) ?? new Set()).add(a.tripId));
    return m;
  }, [alerts]);
  const firstLoad = status === 'loading' && boards.length === 0;
  const notice = origin ? originMessage(origin) : null;

  const enableLocation = () => {
    if (origin?.kind === 'no-permission' && !origin.canAsk) Linking.openSettings();
    else reload(true);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={status === 'loading' && boards.length > 0} onRefresh={() => reload()} />
      }>
      <ModeSwitch current="rider" />

      <View style={styles.hero}>
        <Text style={Type.display} accessibilityRole="header">
          Buses near you
        </Text>
        <Text style={Type.subhead}>When the next buses arrive at the stops closest to you.</Text>
        <View style={styles.eco}>
          <Icon name="leaf" size={13} color={UI.mintInk} />
          <Text style={styles.ecoText}>All-electric buses</Text>
        </View>
      </View>

      {offline && (
        <Notice icon="offline" tone="sky">
          You&apos;re offline, so these are timetable times. Live buses come back when you reconnect.
        </Notice>
      )}

      {notice && origin && (
        <Notice
          icon="location"
          onPress={origin.kind === 'no-permission' ? enableLocation : undefined}
          action={origin.kind === 'no-permission' ? 'Use my location' : undefined}>
          {notice}
        </Notice>
      )}

      {firstLoad && (
        <View style={styles.loading}>
          <ActivityIndicator color={UI.primaryInk} />
          <Text style={Type.caption}>Finding stops near you…</Text>
        </View>
      )}

      {status === 'error' && (
        <Notice icon="warning" tone="rose" onPress={() => reload()} action="Tap to retry">
          {message ?? 'Something went wrong.'}
        </Notice>
      )}

      <AlertsCard alerts={alerts} now={now} />

      {boards.map((b, i) => (
        <DepartureCard
          key={b.stop.id}
          board={b}
          now={now}
          nearest={i === 0 && origin?.kind === 'nearby'}
          onAlert={(d) => setAlertTarget({ departure: d, stop: { id: b.stop.id, name: b.stop.name } })}
          alertTrips={alertTripsByStop.get(b.stop.id)}
        />
      ))}

      {boards.length > 0 && (
        <SourceLegend updatedSecondsAgo={updatedAt ? Math.max(0, Math.round((now - updatedAt) / 1000)) : null} />
      )}

      <PillButton label="Live map" icon="map" onPress={() => router.push('/map')} />

      <Text style={[Type.micro, styles.disclaimer]}>
        Concept app, not affiliated with TANA or the Government of Botswana. Buses and timetable are simulated.
      </Text>
      <AlertSheet target={alertTarget} onClose={() => setAlertTarget(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: UI.background },
  container: { paddingHorizontal: Space.xl, paddingTop: Space.sm, paddingBottom: Space.xxl * 2, gap: Space.xl },
  hero: { gap: Space.sm, marginTop: Space.lg },
  eco: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: UI.mint,
    borderRadius: Radius.pill,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
    marginTop: Space.xs,
  },
  ecoText: { fontSize: 13, fontWeight: '600', color: UI.mintInk },
  loading: { flexDirection: 'row', alignItems: 'center', gap: Space.md, paddingVertical: Space.lg },
  disclaimer: { textAlign: 'center', paddingHorizontal: Space.lg },
});
