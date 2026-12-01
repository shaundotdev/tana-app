import * as Location from 'expo-location';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';

import { api, type Assignment, type EndReason, type RouteDetail, type Vehicle } from '@/lib/api';
import { getDriverVehicleId } from '@/lib/driver';
import type { Direction } from '@/lib/eta';

const SEND_EVERY_MS = 5_000;
const KEEP_AWAKE_TAG = 'driver-trip';
/** On the route line and this close to the destination counts as arrived. */
const ARRIVED_WITHIN_M = 60;
/** ...but only after being at least this far from it, so a trip can't "arrive" the moment it starts. */
const MIN_TRIP_M = 500;

export type Trip = {
  vehicleId: string;
  tripId: string;
  routeId: string;
  direction: Direction;
  origin: Assignment['origin'];
  destination: Assignment['destination'];
};

export type ActiveState = {
  phase: 'active';
  trip: Trip;
  startedAt: number;
  hasFix: boolean;
  lastSentAt: number | null;
  lastError: string | null;
  sent: number;
  /** The server's view of this bus after the last report: next stop, ETA, off-route. */
  vehicle: Vehicle | null;
  /** Metres left along the route to the destination, once the bus has been located on it. */
  remainingM: number | null;
  totalM: number;
};

export type DriverState =
  | { phase: 'locating' }
  | { phase: 'denied'; canAsk: boolean }
  | { phase: 'error'; message: string }
  | { phase: 'assigned'; assignment: Assignment; starting: boolean }
  | ActiveState
  | { phase: 'finished'; trip: Trip; reason: EndReason; minutes: number; sent: number };

/** Metres from the bus to the destination along the line, in its direction of travel. */
function remainingTo(route: RouteDetail, destinationId: string, direction: Direction, distAlongM: number) {
  const dest = route.stops.find((s) => s.stop_id === destinationId);
  if (!dest) return null;
  return Math.max(0, direction === 'outbound' ? dest.dist_m - distAlongM : distAlongM - dest.dist_m);
}

/**
 * Driver mode. The server assigns the trip (route, direction, scheduled run); the driver only
 * starts it. While active, the phone's GPS goes to the same endpoint the simulator uses every
 * 5 s. The trip ends by itself at the destination; ending early needs a reason, which the
 * server logs for the operator.
 */
export function useDriverTrip(routes: RouteDetail[]) {
  const [state, setState] = useState<DriverState>({ phase: 'locating' });
  const routesRef = useRef(routes);
  const tripRef = useRef<Trip | null>(null);
  const fixRef = useRef<Location.LocationObject | null>(null);
  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);
  const sentRef = useRef(0);
  const farthestRef = useRef(0);

  useEffect(() => {
    routesRef.current = routes;
  }, [routes]);

  const stopSending = useCallback(() => {
    watchRef.current?.remove();
    watchRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {}); // throws if it never activated
  }, []);

  const finish = useCallback(
    (reason: EndReason) => {
      const trip = tripRef.current;
      if (!trip) return;
      stopSending();
      tripRef.current = null;
      fixRef.current = null;
      setState({
        phase: 'finished',
        trip,
        reason,
        minutes: Math.max(0, Math.round((Date.now() - startedAtRef.current) / 60_000)),
        sent: sentRef.current,
      });
      api.endTrip(trip.vehicleId, reason).catch(() => {}); // 404 if the server already dropped it
    },
    [stopSending],
  );

  const send = useCallback(async () => {
    const trip = tripRef.current;
    const fix = fixRef.current;
    if (!trip || !fix) return;
    const mps = fix.coords.speed;
    try {
      const { vehicle } = await api.postPosition({
        vehicle_id: trip.vehicleId,
        trip_id: trip.tripId,
        route_id: trip.routeId,
        direction: trip.direction,
        lat: fix.coords.latitude,
        lon: fix.coords.longitude,
        speed_kmh: mps !== null && mps >= 0 ? Math.min(mps * 3.6, 150) : null,
        timestamp: new Date(fix.timestamp).toISOString(),
      });
      if (tripRef.current !== trip) return; // trip ended while the request was in flight
      sentRef.current += 1;

      const route = routesRef.current.find((r) => r.id === trip.routeId);
      const remaining =
        route && !vehicle.off_route
          ? remainingTo(route, trip.destination.id, trip.direction, vehicle.dist_along_m)
          : null;
      if (remaining !== null) farthestRef.current = Math.max(farthestRef.current, remaining);

      setState((s) =>
        s.phase === 'active'
          ? {
              ...s,
              lastSentAt: Date.now(),
              lastError: null,
              sent: sentRef.current,
              vehicle,
              remainingM: remaining ?? s.remainingM,
            }
          : s,
      );
      if (remaining !== null && remaining <= ARRIVED_WITHIN_M && farthestRef.current >= MIN_TRIP_M) finish('arrived');
    } catch (e) {
      if (tripRef.current !== trip) return;
      setState((s) => (s.phase === 'active' ? { ...s, lastError: (e as Error).message } : s));
    }
  }, [finish]);

  /** Ask the server which trip this bus runs next, based on where it is. */
  const loadAssignment = useCallback(async () => {
    setState({ phase: 'locating' });
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      setState({ phase: 'denied', canAsk: perm.canAskAgain });
      return;
    }
    let coords: Location.LocationObjectCoords | null = null;
    try {
      const pos =
        (await Location.getLastKnownPositionAsync({ maxAge: 60_000 })) ??
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      coords = pos.coords;
    } catch {
      // No fix yet: the server falls back to this bus's roster slot.
    }
    try {
      const assignment = await api.assignment(await getDriverVehicleId(), coords?.latitude, coords?.longitude);
      setState({ phase: 'assigned', assignment, starting: false });
    } catch (e) {
      setState({ phase: 'error', message: (e as Error).message });
    }
  }, []);

  const start = useCallback(
    async (assignment: Assignment) => {
      setState({ phase: 'assigned', assignment, starting: true });
      const route = routesRef.current.find((r) => r.id === assignment.route_id);
      const origin = route?.stops.find((s) => s.stop_id === assignment.origin.id);
      const dest = route?.stops.find((s) => s.stop_id === assignment.destination.id);
      const trip: Trip = {
        vehicleId: assignment.vehicle_id,
        tripId: assignment.trip_id,
        routeId: assignment.route_id,
        direction: assignment.direction,
        origin: assignment.origin,
        destination: assignment.destination,
      };
      tripRef.current = trip;
      fixRef.current = null;
      startedAtRef.current = Date.now();
      sentRef.current = 0;
      farthestRef.current = 0;
      setState({
        phase: 'active',
        trip,
        startedAt: startedAtRef.current,
        hasFix: false,
        lastSentAt: null,
        lastError: null,
        sent: 0,
        vehicle: null,
        remainingM: null,
        totalM: origin && dest ? Math.abs(dest.dist_m - origin.dist_m) : 0,
      });
      activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});

      try {
        const sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: SEND_EVERY_MS, distanceInterval: 0 },
          (loc) => {
            const first = fixRef.current === null;
            fixRef.current = loc;
            if (first) {
              setState((s) => (s.phase === 'active' ? { ...s, hasFix: true } : s));
              send(); // appear on the map right away, not 5 s later
            }
          },
        );
        if (tripRef.current !== trip) {
          sub.remove();
          return;
        }
        watchRef.current = sub;
      } catch (e) {
        setState((s) => (s.phase === 'active' ? { ...s, lastError: `GPS unavailable: ${(e as Error).message}` } : s));
      }
      // watchPosition doesn't honour timeInterval on iOS, so a timer sets the pace.
      timerRef.current = setInterval(send, SEND_EVERY_MS);
    },
    [send],
  );

  useEffect(() => {
    loadAssignment();
  }, [loadAssignment]);

  // If the screen goes away mid-trip, don't leave a ghost bus on the map.
  useEffect(() => () => finish('unspecified'), [finish]);

  return { state, loadAssignment, start, endEarly: finish };
}
