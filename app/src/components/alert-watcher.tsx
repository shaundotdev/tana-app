import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Radius, Shadow, Space, Type, UI } from '@/constants/tana';
import { useAlerts } from '@/hooks/use-alerts';
import { fireAt, getAlerts, matchDeparture, pruneAlerts, refreshAlert } from '@/lib/alerts';
import { api, type Departure } from '@/lib/api';
import { cachedRoutes } from '@/lib/cache';
import { scheduledDepartures } from '@/lib/timetable';

const CHECK_EVERY_MS = 20_000;

async function departuresAt(stopId: string): Promise<Departure[]> {
  try {
    return (await api.departures(stopId, 20)).departures;
  } catch {
    const routes = await cachedRoutes(); // offline: follow the timetable instead
    return routes ? scheduledDepartures(routes, stopId, Date.now(), 20) : [];
  }
}

/**
 * Mounted once at the root. While the app is open it keeps every alert pointed at its bus's
 * latest ETA (rescheduling the phone notification), and shows an in-app banner for alerts
 * that have no phone notification (notifications off, or web).
 */
export function AlertWatcher() {
  const alerts = useAlerts();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const stopKey = useMemo(() => [...new Set(alerts.map((a) => a.stopId))].sort().join(','), [alerts]);

  useEffect(() => {
    if (!stopKey) return;
    let cancelled = false;
    const check = async () => {
      for (const stopId of stopKey.split(',')) {
        const deps = await departuresAt(stopId);
        if (cancelled) return;
        // Read fresh from the store each pass, since refreshAlert replaces entries.
        for (const a of getAlerts().filter((x) => x.stopId === stopId)) {
          const d = matchDeparture(a, deps);
          if (d) await refreshAlert(a.id, d);
        }
      }
      pruneAlerts();
    };
    check();
    const t = setInterval(check, CHECK_EVERY_MS);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [stopKey]);

  // A clock for the in-app banner, only while some alert relies on it.
  const inAppOnly = alerts.some((a) => a.notificationId === null);
  useEffect(() => {
    if (!inAppOnly) return;
    const t = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(t);
  }, [inAppOnly]);

  const due = alerts.find((a) => a.notificationId === null && fireAt(a) <= now && !dismissed.has(a.id));
  if (!due) return null;

  const mins = Math.max(0, Math.ceil((Date.parse(due.time) - now) / 60_000));
  return (
    <View style={[styles.wrap, { top: insets.top + Space.sm }]} pointerEvents="box-none">
      <View style={styles.toast} accessibilityLiveRegion="assertive" accessibilityRole="alert">
        <View style={styles.bell}>
          <Icon name="bellOn" size={18} color={UI.primaryInk} />
        </View>
        <View style={styles.body}>
          <Text style={Type.heading}>Bus to {due.headsign} is close</Text>
          <Text style={Type.caption}>
            {mins <= 0 ? 'Arriving now' : `Arrives in ${mins} min`} at {due.stopName}
          </Text>
        </View>
        <Pressable
          onPress={() => setDismissed((s) => new Set(s).add(due.id))}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Dismiss">
          <Icon name="close" size={16} color={UI.textTertiary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: Space.lg, right: Space.lg, zIndex: 100 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    backgroundColor: UI.surface,
    borderRadius: Radius.inner,
    borderWidth: 1,
    borderColor: UI.hairline,
    padding: Space.lg,
    ...Shadow.float,
  },
  bell: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: UI.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 2 },
});
