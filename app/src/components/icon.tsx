import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';

import { UI } from '@/constants/tana';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

// SF Symbols on iOS, Material Symbols on Android and web.
const ICONS = {
  rider: { ios: 'figure.stand', android: 'person', web: 'person' },
  driver: { ios: 'steeringwheel', android: 'directions_bus', web: 'directions_bus' },
  bus: { ios: 'bus.fill', android: 'directions_bus', web: 'directions_bus' },
  live: { ios: 'dot.radiowaves.left.and.right', android: 'sensors', web: 'sensors' },
  scheduled: { ios: 'clock', android: 'schedule', web: 'schedule' },
  walk: { ios: 'figure.walk', android: 'directions_walk', web: 'directions_walk' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  map: { ios: 'map', android: 'map', web: 'map' },
  leaf: { ios: 'leaf.fill', android: 'eco', web: 'eco' },
  check: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  circle: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  stop: { ios: 'stop.fill', android: 'stop', web: 'stop' },
  speed: { ios: 'speedometer', android: 'speed', web: 'speed' },
  signpost: { ios: 'signpost.right', android: 'signpost', web: 'signpost' },
  flag: { ios: 'flag.checkered', android: 'sports_score', web: 'sports_score' },
  wrench: { ios: 'wrench.and.screwdriver', android: 'build', web: 'build' },
  emergency: { ios: 'cross.case', android: 'emergency', web: 'emergency' },
  detour: { ios: 'arrow.triangle.turn.up.right.diamond', android: 'alt_route', web: 'alt_route' },
  unwell: { ios: 'heart.text.square', android: 'sick', web: 'sick' },
  more: { ios: 'ellipsis.circle', android: 'more_horiz', web: 'more_horiz' },
  hand: { ios: 'hand.tap', android: 'touch_app', web: 'touch_app' },
  bell: { ios: 'bell', android: 'notifications', web: 'notifications' },
  bellOn: { ios: 'bell.fill', android: 'notifications_active', web: 'notifications_active' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  offline: { ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' },
  location: { ios: 'location.fill', android: 'near_me', web: 'near_me' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  repeat: { ios: 'arrow.triangle.2.circlepath', android: 'repeat', web: 'repeat' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  warning: { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' },
} satisfies Record<string, SymbolName>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18, color = UI.text }: { name: IconName; size?: number; color?: string }) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}
