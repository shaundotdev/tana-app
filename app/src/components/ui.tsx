import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Radius, Shadow, SourceColors, Space, Type, UI } from '@/constants/tana';
import { pastel } from '@/lib/color';

/** White rounded card with a faint shadow fading out underneath. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Icon-only live/scheduled marker; the meaning is spoken by screen readers and shown once in a legend. */
export function SourceBadge({ live, size = 'md' }: { live: boolean; size?: 'sm' | 'md' }) {
  const c = live ? SourceColors.live : SourceColors.scheduled;
  const dim = size === 'sm' ? 22 : 26;
  return (
    <View
      style={[styles.badge, { backgroundColor: c.bg, width: dim, height: dim }]}
      accessible
      accessibilityLabel={live ? 'Live' : 'Scheduled'}>
      <Icon name={live ? 'live' : 'scheduled'} size={size === 'sm' ? 12 : 14} color={c.ink} />
    </View>
  );
}

/** Explains the icon-only badges once per screen, with how fresh the data is. */
export function SourceLegend({ updatedSecondsAgo }: { updatedSecondsAgo?: number | null }) {
  return (
    <View style={styles.legend}>
      <View style={styles.legendItem}>
        <SourceBadge live size="sm" />
        <Text style={Type.micro}>Live estimate</Text>
      </View>
      <View style={styles.legendItem}>
        <SourceBadge live={false} size="sm" />
        <Text style={Type.micro}>Scheduled time</Text>
      </View>
      {updatedSecondsAgo != null && (
        <View style={styles.legendItem} accessible accessibilityLabel={`Updated ${updatedSecondsAgo} seconds ago. Pull down to refresh.`}>
          <Icon name="refresh" size={12} color={UI.textTertiary} />
          <Text style={Type.micro}>{updatedSecondsAgo} s ago</Text>
        </View>
      )}
    </View>
  );
}

/** A rounded pastel square with a bus in the route's colour. */
export function RouteGlyph({ color, size = 40 }: { color: string; size?: number }) {
  return (
    <View style={[styles.glyph, { backgroundColor: pastel(color), width: size, height: size }]}>
      <Icon name="bus" size={size * 0.45} color={color} />
    </View>
  );
}

/** Pill-shaped segmented control: a quiet grey track with a white, shadowed thumb. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; icon?: IconName; hint?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && styles.segmentActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityHint={o.hint}>
            {o.icon && <Icon name={o.icon} size={16} color={active ? UI.primaryInk : UI.textTertiary} />}
            <Text style={[styles.segmentText, active && styles.segmentTextActive]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Rounded pastel button: blue for the main action, rose for stopping something. */
export function PillButton({
  label,
  icon,
  onPress,
  tone = 'primary',
  disabled = false,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  tone?: 'primary' | 'danger';
  disabled?: boolean;
}) {
  const bg = tone === 'danger' ? UI.rose : UI.primary;
  const ink = tone === 'danger' ? UI.roseInk : UI.primaryInk;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.button, { backgroundColor: bg }, (pressed || disabled) && { opacity: 0.55 }]}
      accessibilityRole="button"
      accessibilityState={{ disabled }}>
      {icon && <Icon name={icon} size={18} color={ink} />}
      <Text style={[styles.buttonText, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

/** Soft coloured note with an icon, for location hints and errors. */
export function Notice({
  icon,
  tone = 'butter',
  children,
  action,
  onPress,
}: {
  icon: IconName;
  tone?: 'butter' | 'rose' | 'sky';
  children: ReactNode;
  action?: string;
  onPress?: () => void;
}) {
  const bg = { butter: UI.butter, rose: UI.rose, sky: UI.sky }[tone];
  const ink = { butter: UI.butterInk, rose: UI.roseInk, sky: UI.skyInk }[tone];
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[styles.notice, { backgroundColor: bg }]}>
      <Icon name={icon} size={18} color={ink} />
      <View style={styles.noticeBody}>
        <Text style={[Type.caption, { color: ink }]}>{children}</Text>
        {action && <Text style={[styles.noticeAction, { color: ink }]}>{action}</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: UI.surface,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: UI.hairline,
    padding: Space.xl,
    ...Shadow.card,
  },
  badge: { borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  glyph: { borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  track: { flexDirection: 'row', backgroundColor: UI.muted, borderRadius: Radius.pill, padding: 4 },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    paddingVertical: 10,
    borderRadius: Radius.pill,
  },
  segmentActive: { backgroundColor: UI.surface, ...Shadow.pill },
  segmentText: { fontSize: 15, fontWeight: '500', color: UI.textTertiary },
  segmentTextActive: { color: UI.text, fontWeight: '600' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    backgroundColor: UI.primary,
    borderRadius: Radius.pill,
    paddingVertical: 16,
  },
  buttonText: { fontSize: 16, fontWeight: '600', color: UI.primaryInk },
  notice: { flexDirection: 'row', gap: Space.md, borderRadius: Radius.inner, padding: Space.lg },
  noticeBody: { flex: 1, gap: Space.xs },
  noticeAction: { fontSize: 13, fontWeight: '600' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: Space.lg, rowGap: Space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
