import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { arrivalText } from '@/components/departure-card';
import { Icon } from '@/components/icon';
import { Notice, PillButton, RouteGlyph } from '@/components/ui';
import { Radius, Shadow, Space, Type, UI } from '@/constants/tana';
import { useNow } from '@/hooks/use-now';
import { addAlert } from '@/lib/alerts';
import type { Departure } from '@/lib/api';

export type AlertTarget = { departure: Departure; stop: { id: string; name: string } };

const LEADS = [2, 5, 10];

/** Bottom sheet: "Alert me when this bus is N minutes from the stop." */
export function AlertSheet({ target, onClose }: { target: AlertTarget | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const now = useNow(15_000);
  const [lead, setLead] = useState(5);
  const [saving, setSaving] = useState(false);
  const [inAppOnly, setInAppOnly] = useState(false);

  const close = () => {
    setInAppOnly(false);
    onClose();
  };

  const save = async () => {
    if (!target) return;
    setSaving(true);
    const allowed = await addAlert(target.departure, target.stop, lead);
    setSaving(false);
    if (allowed) close();
    else setInAppOnly(true); // keep the sheet open to explain
  };

  const d = target?.departure;
  const arrival = d ? arrivalText(Date.parse(d.time) - now, d.time) : null;

  return (
    <Modal visible={target !== null} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close" />
      {d && target && (
        <View style={[styles.sheet, { paddingBottom: Space.xl + insets.bottom }]}>
          <View style={styles.header}>
            <Text style={Type.title}>Notify me</Text>
            <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
              <Icon name="close" size={18} color={UI.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.bus}>
            <RouteGlyph color={d.route_color} size={40} />
            <View style={styles.flex}>
              <Text style={Type.body}>Bus to {d.headsign}</Text>
              <Text style={Type.caption}>
                At {target.stop.name} · arrives {[arrival?.prefix, arrival?.value].filter(Boolean).join(' ')}
              </Text>
            </View>
          </View>

          {inAppOnly ? (
            <Notice icon="bell" tone="sky">
              Alert saved, but notifications are off for this app, so you&apos;ll only see it while the app is open.
              Turn them on in Settings to get it on your lock screen.
            </Notice>
          ) : (
            <>
              <Text style={Type.subhead}>Alert me when the bus is this far from the stop:</Text>
              <View style={styles.leads} accessibilityRole="radiogroup">
                {LEADS.map((m) => {
                  const selected = m === lead;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setLead(m)}
                      style={[styles.lead, selected && styles.leadSelected]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      accessibilityLabel={`${m} minutes away`}>
                      <Text style={[styles.leadValue, selected && { color: UI.primaryInk }]}>{m}</Text>
                      <Text style={[Type.caption, selected && { color: UI.primaryInk }]}>min away</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {inAppOnly ? (
            <PillButton label="Done" onPress={close} />
          ) : (
            <PillButton label={saving ? 'Setting alert…' : 'Set alert'} icon="bell" disabled={saving} onPress={save} />
          )}
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.25)' },
  sheet: {
    backgroundColor: UI.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Space.xl,
    gap: Space.xl,
    ...Shadow.float,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bus: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  flex: { flex: 1, gap: 2 },
  leads: { flexDirection: 'row', gap: Space.md },
  lead: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Space.lg,
    borderRadius: Radius.inner,
    borderWidth: 1.5,
    borderColor: UI.hairline,
  },
  leadSelected: { borderColor: UI.primaryInk, backgroundColor: '#F5F9FF' },
  leadValue: { fontSize: 24, fontWeight: '700', color: UI.text },
});
