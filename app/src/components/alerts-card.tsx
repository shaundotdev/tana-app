import { Pressable, StyleSheet, Text, View } from 'react-native';

import { arrivalText } from '@/components/departure-card';
import { Icon } from '@/components/icon';
import { Card, RouteGlyph } from '@/components/ui';
import { Space, Type, UI } from '@/constants/tana';
import { type BusAlert, fireAt, removeAlert } from '@/lib/alerts';

/** The rider's active "Notify me" alerts, each with a cancel button. */
export function AlertsCard({ alerts, now }: { alerts: BusAlert[]; now: number }) {
  if (alerts.length === 0) return null;
  const sorted = [...alerts].sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  return (
    <Card style={styles.card}>
      <View style={styles.title}>
        <Icon name="bellOn" size={16} color={UI.primaryInk} />
        <Text style={Type.heading}>Your alerts</Text>
      </View>
      {sorted.map((a) => {
        const arrival = arrivalText(Date.parse(a.time) - now, a.time);
        const sent = fireAt(a) <= now;
        return (
          <View key={a.id} style={styles.row}>
            <RouteGlyph color={a.routeColor} size={36} />
            <View style={styles.main}>
              <Text style={Type.body} numberOfLines={1}>
                {a.headsign} bus at {a.stopName}
              </Text>
              <Text style={[Type.caption, sent && { color: UI.primaryInk }]} numberOfLines={1}>
                {sent ? 'Alert sent' : `Alert ${a.leadMin} min before`} · arrives {[arrival.prefix, arrival.value].filter(Boolean).join(' ')}
              </Text>
            </View>
            <Pressable
              onPress={() => removeAlert(a.id)}
              hitSlop={10}
              style={styles.remove}
              accessibilityRole="button"
              accessibilityLabel={`Cancel alert for the ${a.headsign} bus at ${a.stopName}`}>
              <Icon name="close" size={14} color={UI.textSecondary} />
            </Pressable>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Space.lg },
  title: { flexDirection: 'row', alignItems: 'center', gap: Space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  main: { flex: 1, gap: 2 },
  remove: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.muted,
  },
});
