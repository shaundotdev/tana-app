import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { HoldButton } from '@/components/hold-button';
import { Icon, type IconName } from '@/components/icon';
import { ModeSwitch } from '@/components/mode-switch';
import { RouteMap } from '@/components/route-map';
import { Card, Notice, PillButton, RouteGlyph } from '@/components/ui';
import { Radius, Space, Type, UI } from '@/constants/tana';
import { type ActiveState, type DriverState, useDriverTrip } from '@/hooks/use-driver-trip';
import { useLiveVehicles } from '@/hooks/use-live-vehicles';
import { useNow } from '@/hooks/use-now';
import { useRoutes } from '@/hooks/use-routes';
import type { Assignment, EndReason, RouteDetail } from '@/lib/api';

/** A report older than this means riders are no longer seeing fresh positions. */
const FRESH_MS = 15_000;
/** Further than this from the starting stop and the driver is told to go there first. */
const AT_ORIGIN_M = 300;

const EARLY_REASONS: { value: Exclude<EndReason, 'arrived' | 'unspecified'>; label: string; icon: IconName }[] = [
  { value: 'breakdown', label: 'Breakdown', icon: 'wrench' },
  { value: 'emergency', label: 'Emergency', icon: 'emergency' },
  { value: 'diversion', label: 'Road closed', icon: 'detour' },
  { value: 'driver_unwell', label: 'Feeling unwell', icon: 'unwell' },
  { value: 'other', label: 'Other', icon: 'more' },
];

const REASON_TEXT: Record<EndReason, string> = {
  arrived: 'Arrived',
  breakdown: 'Breakdown',
  emergency: 'Emergency',
  diversion: 'Road closed',
  driver_unwell: 'Feeling unwell',
  other: 'Other',
  unspecified: 'Left driver mode',
};

const clock = (iso: string) => iso.slice(11, 16); // Gaborone local time from the API
const km = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

export default function DriverHome() {
  const { routes, status: routesStatus, reload } = useRoutes();
  const { state, loadAssignment, start, endEarly } = useDriverTrip(routes);

  const routeId =
    state.phase === 'assigned' ? state.assignment.route_id : 'trip' in state ? state.trip.routeId : undefined;
  const route = routes.find((r) => r.id === routeId);
  const busy = state.phase === 'active';

  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.container}>
      {/* Hidden during a trip so the driver can't leave driver mode by accident. */}
      {!busy && <ModeSwitch current="driver" />}

      <Hero state={state} />

      {route && state.phase !== 'finished' && <DriverMap route={route} />}

      {(state.phase === 'locating' || (routesStatus === 'loading' && !route && state.phase === 'assigned')) && (
        <View style={styles.loading}>
          <ActivityIndicator color={UI.primaryInk} />
          <Text style={Type.caption}>Getting your trip…</Text>
        </View>
      )}
      {state.phase === 'denied' && (
        <Notice
          icon="location"
          tone="rose"
          onPress={state.canAsk ? loadAssignment : () => Linking.openSettings()}
          action={state.canAsk ? 'Allow location' : 'Open settings'}>
          Driver mode needs your location to assign your trip and show your bus to riders.
        </Notice>
      )}
      {(state.phase === 'error' || routesStatus === 'error') && (
        <Notice
          icon="warning"
          tone="rose"
          onPress={() => {
            reload();
            loadAssignment();
          }}
          action="Tap to retry">
          {state.phase === 'error' ? state.message : "Couldn't load the routes."}
        </Notice>
      )}

      {state.phase === 'assigned' && route && (
        <AssignedTrip assignment={state.assignment} route={route} starting={state.starting} onStart={() => start(state.assignment)} />
      )}
      {state.phase === 'active' && route && <ActiveTrip state={state} route={route} onEndEarly={endEarly} />}
      {state.phase === 'finished' && <FinishedTrip state={state} onNext={loadAssignment} />}
    </ScrollView>
  );
}

function Hero({ state }: { state: DriverState }) {
  const [title, sub] =
    state.phase === 'active'
      ? ['On a trip', 'Riders can see your bus move on the map and get live arrival times.']
      : state.phase === 'finished'
        ? state.reason === 'arrived'
          ? ['Trip complete', 'You reached the end of the route.']
          : ['Trip ended early', 'Your bus has been removed from the rider map.']
        : ['Your next trip', 'Assigned from the timetable. Check it, then start when you depart.'];
  return (
    <View style={styles.hero}>
      <Text style={Type.display} accessibilityRole="header">
        {title}
      </Text>
      <Text style={Type.subhead}>{sub}</Text>
    </View>
  );
}

/** The assigned route with every live bus on it, including this one once the trip starts. */
function DriverMap({ route }: { route: RouteDetail }) {
  const routes = useMemo(() => [route], [route]);
  const ids = useMemo(() => [route.id], [route]);
  const { vehicles } = useLiveVehicles(ids);
  return (
    <View style={styles.mapBox}>
      <RouteMap routes={routes} vehicles={vehicles} />
    </View>
  );
}

/** From → to, drawn as a two-stop line. */
function Journey({ from, to, color }: { from: string; to: string; color: string }) {
  return (
    <View style={styles.journey}>
      <View style={styles.journeyRail}>
        <View style={[styles.journeyDot, { borderColor: color }]} />
        <View style={[styles.journeyLine, { backgroundColor: color }]} />
        <View style={[styles.journeyDot, styles.journeyEnd, { backgroundColor: color, borderColor: color }]} />
      </View>
      <View style={styles.journeyStops}>
        <View>
          <Text style={Type.caption}>From</Text>
          <Text style={Type.heading}>{from}</Text>
        </View>
        <View>
          <Text style={Type.caption}>To</Text>
          <Text style={Type.heading}>{to}</Text>
        </View>
      </View>
    </View>
  );
}

function AssignedTrip({
  assignment: a,
  route,
  starting,
  onStart,
}: {
  assignment: Assignment;
  route: RouteDetail;
  starting: boolean;
  onStart: () => void;
}) {
  const now = useNow(15_000);
  const minsToDepart = Math.round((Date.parse(a.scheduled_departure) - now) / 60_000);
  const departIn =
    minsToDepart >= 60
      ? `in ${Math.floor(minsToDepart / 60)} h ${minsToDepart % 60} min`
      : minsToDepart > 1
        ? `in ${minsToDepart} min`
        : minsToDepart >= -1
          ? 'now'
          : `${-minsToDepart} min late`;
  const farFromStart = a.distance_to_origin_m !== null && a.distance_to_origin_m > AT_ORIGIN_M;

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.routeRow}>
          <RouteGlyph color={route.color} size={40} />
          <View style={styles.flex}>
            <Text style={Type.body}>{route.name}</Text>
            <Text style={Type.caption}>Trip {a.trip_id.split('-').pop()}</Text>
          </View>
        </View>
        <Journey from={a.origin.name} to={a.destination.name} color={route.color} />
        <View style={styles.divider} />
        <Fact icon="scheduled" label="Departs" value={`${clock(a.scheduled_departure)} · ${departIn}`} />
        <Fact icon="flag" label="Distance" value={km(Math.abs(route.stops[route.stops.length - 1].dist_m - route.stops[0].dist_m))} />
      </Card>

      {farFromStart && (
        <Notice icon="location">
          You&apos;re {km(a.distance_to_origin_m ?? 0)} from {a.origin.name}. Drive there to start the trip on time.
        </Notice>
      )}

      <PillButton label={starting ? 'Starting…' : 'Start trip'} icon="play" disabled={starting} onPress={onStart} />
      <Text style={[Type.micro, styles.footnote]}>
        The trip ends by itself when you reach {a.destination.name}. Keep the app open while driving.
      </Text>
    </>
  );
}

function statusLight(s: ActiveState, now: number) {
  const fresh = s.lastSentAt !== null && now - s.lastSentAt <= FRESH_MS;
  if (!s.hasFix) return { color: UI.butterInk, bg: UI.butter, title: 'Finding your location…', detail: 'Waiting for GPS' };
  if (fresh) return { color: UI.mintInk, bg: UI.mint, title: 'Live', detail: 'Riders can see your bus' };
  if (s.lastError) return { color: UI.roseInk, bg: UI.rose, title: 'Not sending', detail: s.lastError };
  return { color: UI.butterInk, bg: UI.butter, title: 'Connecting…', detail: 'Sending your first position' };
}

function nextStopText(s: ActiveState, id: string | undefined, name: string | undefined, eta: string | null) {
  if (!s.vehicle) return 'Waiting for GPS…';
  if (s.vehicle.off_route) return 'Back on the route first';
  if (!id || !name) return s.trip.destination.name;
  if (id === s.trip.origin.id) return `Departing ${name}`;
  return eta ? `${name}, ${eta}` : name;
}

function ActiveTrip({
  state,
  route,
  onEndEarly,
}: {
  state: ActiveState;
  route: RouteDetail;
  onEndEarly: (reason: EndReason) => void;
}) {
  const now = useNow(1000);
  const [showEnd, setShowEnd] = useState(false);
  const [reason, setReason] = useState<EndReason | null>(null);
  const light = statusLight(state, now);
  const v = state.vehicle;
  const nextStop = route.stops.find((s) => s.stop_id === v?.next_stop_id);
  const nextEta =
    v?.next_stop_eta_s != null ? (v.next_stop_eta_s < 60 ? 'arriving now' : `in ${Math.ceil(v.next_stop_eta_s / 60)} min`) : null;
  const ago = state.lastSentAt !== null ? Math.max(0, Math.round((now - state.lastSentAt) / 1000)) : null;
  const done =
    state.remainingM !== null && state.totalM > 0 ? Math.min(1, Math.max(0, 1 - state.remainingM / state.totalM)) : 0;

  return (
    <>
      <Card style={styles.card}>
        <View
          style={styles.statusRow}
          accessible
          accessibilityLiveRegion="polite"
          accessibilityLabel={`${light.title}. ${light.detail}`}>
          <View style={[styles.lightHalo, { backgroundColor: light.bg }]}>
            <View style={[styles.lightDot, { backgroundColor: light.color }]} />
          </View>
          <View style={styles.flex}>
            <Text style={[Type.title, { color: light.color }]}>{light.title}</Text>
            <Text style={Type.caption} numberOfLines={2}>
              {light.detail}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <Journey from={state.trip.origin.name} to={state.trip.destination.name} color={route.color} />
        <View
          style={styles.progressTrack}
          accessible
          accessibilityLabel={`Trip ${Math.round(done * 100)} percent complete`}>
          <View style={[styles.progressFill, { width: `${done * 100}%`, backgroundColor: route.color }]} />
        </View>

        <Fact
          icon="flag"
          label="To go"
          value={state.remainingM !== null ? km(state.remainingM) : v?.off_route ? 'Off route' : 'Locating…'}
        />
        <Fact icon="signpost" label="Next stop" value={nextStopText(state, nextStop?.stop_id, nextStop?.name, nextEta)} />
        <Fact
          icon="speed"
          label="Speed"
          // Above 130 km/h is a GPS jump, not a bus.
          value={v?.speed_kmh != null && v.speed_kmh <= 130 ? `${Math.round(v.speed_kmh)} km/h` : 'Measuring…'}
        />
        <Fact icon="refresh" label="Last update" value={ago !== null ? `${ago} s ago · ${state.sent} sent` : 'Not yet'} />
      </Card>

      {v?.off_route && (
        <Notice icon="warning">
          You&apos;re more than 500 m from the route. Riders can see your bus, but it won&apos;t give them arrival
          times until you&apos;re back on the route.
        </Notice>
      )}

      <Text style={[Type.micro, styles.footnote]}>
        The trip ends by itself at {state.trip.destination.name}. Keep the app open: your phone stops sharing when
        it&apos;s closed.
      </Text>

      {!showEnd ? (
        <Pressable onPress={() => setShowEnd(true)} style={styles.linkButton} accessibilityRole="button">
          <Text style={styles.link}>Can&apos;t finish this trip?</Text>
        </Pressable>
      ) : (
        <Card style={styles.card}>
          <View style={styles.flex}>
            <Text style={Type.heading}>End trip early</Text>
            <Text style={Type.caption}>
              Riders waiting further along will lose this bus. Your reason is reported to the operator with the trip.
            </Text>
          </View>
          <View style={styles.reasons} accessibilityRole="radiogroup">
            {EARLY_REASONS.map((r) => {
              const selected = reason === r.value;
              return (
                <Pressable
                  key={r.value}
                  onPress={() => setReason(r.value)}
                  style={[styles.reason, selected && styles.reasonSelected]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}>
                  <Icon name={r.icon} size={15} color={selected ? UI.roseInk : UI.textSecondary} />
                  <Text style={[styles.reasonText, selected && { color: UI.roseInk }]}>{r.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <HoldButton
            label={reason ? 'Hold to end trip' : 'Choose a reason first'}
            icon="hand"
            disabled={!reason}
            onConfirm={() => reason && onEndEarly(reason)}
          />
          <Pressable
            onPress={() => {
              setShowEnd(false);
              setReason(null);
            }}
            style={styles.linkButton}
            accessibilityRole="button">
            <Text style={styles.link}>Keep driving</Text>
          </Pressable>
        </Card>
      )}
    </>
  );
}

function FinishedTrip({
  state,
  onNext,
}: {
  state: Extract<DriverState, { phase: 'finished' }>;
  onNext: () => void;
}) {
  const arrived = state.reason === 'arrived';
  return (
    <>
      <Card style={[styles.card, styles.center]}>
        <View style={[styles.lightHalo, styles.bigHalo, { backgroundColor: arrived ? UI.mint : UI.rose }]}>
          <Icon name={arrived ? 'flag' : 'stop'} size={26} color={arrived ? UI.mintInk : UI.roseInk} />
        </View>
        <Text style={Type.title}>{arrived ? state.trip.destination.name : 'Ended before ' + state.trip.destination.name}</Text>
        <Text style={[Type.caption, styles.centerText]}>
          {state.trip.origin.name} → {state.trip.destination.name} · {state.minutes} min · {state.sent} updates sent
        </Text>
        {!arrived && (
          <View style={styles.reasonTag}>
            <Text style={styles.reasonTagText}>Reason reported: {REASON_TEXT[state.reason]}</Text>
          </View>
        )}
      </Card>
      <PillButton label="Get my next trip" icon="refresh" onPress={onNext} />
    </>
  );
}

function Fact({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
      <Icon name={icon} size={15} color={UI.textSecondary} />
      <Text style={[Type.caption, styles.factLabel]}>{label}</Text>
      <Text style={[Type.body, styles.factValue]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: UI.background },
  container: { paddingHorizontal: Space.xl, paddingTop: Space.sm, paddingBottom: Space.xxl * 2, gap: Space.xl },
  hero: { gap: Space.sm, marginTop: Space.lg },
  loading: { flexDirection: 'row', alignItems: 'center', gap: Space.md, paddingVertical: Space.lg },
  mapBox: { height: 240, borderRadius: Radius.card, overflow: 'hidden' },
  card: { gap: Space.lg },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  flex: { flex: 1, gap: 2 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  journey: { flexDirection: 'row', gap: Space.lg },
  journeyRail: { width: 14, alignItems: 'center', paddingVertical: 22 },
  journeyDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, backgroundColor: UI.surface },
  journeyEnd: {},
  journeyLine: { width: 3, flex: 1, opacity: 0.35 },
  journeyStops: { flex: 1, gap: Space.lg },
  divider: { height: 1, backgroundColor: UI.hairline },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: Space.lg },
  lightHalo: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  bigHalo: { width: 64, height: 64, borderRadius: 32 },
  lightDot: { width: 20, height: 20, borderRadius: 10 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: UI.muted, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: Space.sm },
  factLabel: { width: 92 },
  factValue: { flex: 1, textAlign: 'right' },
  footnote: { textAlign: 'center', paddingHorizontal: Space.lg },
  linkButton: { alignSelf: 'center', paddingVertical: Space.sm, paddingHorizontal: Space.lg },
  link: { fontSize: 14, fontWeight: '500', color: UI.textSecondary, textDecorationLine: 'underline' },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: UI.hairline,
  },
  reasonSelected: { borderColor: UI.roseInk, backgroundColor: UI.rose },
  reasonText: { fontSize: 14, fontWeight: '500', color: UI.text },
  reasonTag: { backgroundColor: UI.rose, borderRadius: Radius.pill, paddingHorizontal: Space.md, paddingVertical: 6 },
  reasonTagText: { fontSize: 13, fontWeight: '600', color: UI.roseInk },
});
