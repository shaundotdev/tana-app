import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TanaColors } from '@/constants/tana';
import { type AppMode, saveMode } from '@/lib/mode';

const OPTIONS: { mode: AppMode; label: string; sub: string }[] = [
  { mode: 'rider', label: 'Rider', sub: 'Mopalami' },
  { mode: 'driver', label: 'Driver', sub: 'Mokgweetsi' },
];

/** Segmented Rider / Driver switch. Remembers the choice and swaps the whole navigation stack. */
export function ModeSwitch({ current }: { current: AppMode }) {
  const choose = async (mode: AppMode) => {
    if (mode === current) return;
    await saveMode(mode);
    router.replace(mode === 'rider' ? '/home' : '/driver');
  };

  return (
    <View style={styles.track} accessibilityRole="tablist">
      {OPTIONS.map((o) => {
        const active = o.mode === current;
        return (
          <Pressable
            key={o.mode}
            onPress={() => choose(o.mode)}
            style={[styles.option, active && styles.active]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}>
            <Text style={[styles.label, active && styles.activeText]}>{o.label}</Text>
            <Text style={[styles.sub, active && styles.activeText]}>{o.sub}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', backgroundColor: '#E8EEEB', borderRadius: 12, padding: 4 },
  option: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9 },
  active: { backgroundColor: TanaColors.primary },
  label: { fontSize: 15, fontWeight: '600', color: '#1F2A26' },
  sub: { fontSize: 11, color: '#5B6B64' },
  activeText: { color: '#FFFFFF' },
});
