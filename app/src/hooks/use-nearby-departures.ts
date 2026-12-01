import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { api, type Departure, type NearbyStop, type RouteDetail } from '@/lib/api';
import { cachedRoutes, refreshRoutesCache } from '@/lib/cache';
import { haversineM } from '@/lib/geo';
import { scheduledDepartures } from '@/lib/timetable';

export type BoardStop = { id: string; name: string; distance_m: number | null };
export type Board = { stop: BoardStop; departures: Departure[] };

/** Why these stops are shown. */
export type Origin =
  | { kind: 'nearby' } // stops within walking distance
  | { kind: 'far'; distance_m: number } // nothing within 2 km; showing the nearest stop
  | { kind: 'no-permission'; canAsk: boolean } // location refused; showing the demo stop
  | { kind: 'no-location' } // permission granted but no GPS fix
  | { kind: 'outside' }; // more than 50 km from both routes

type State = {
  status: 'loading' | 'ready' | 'error';
  boards: Board[];
  origin: Origin | null;
  updatedAt: number | null;
  /** True when the server couldn't be reached: stops and times come from the saved timetable. */
  offline: boolean;
  message?: string;
};

const WALKING_RADIUS_M = 2_000;
const MAX_STOPS = 3;
const DEPARTURES_PER_STOP = 4;
const REFRESH_MS = 20_000;

// Busiest interchange on both routes, so the demo still works away from Gaborone.
const DEMO_STOP: BoardStop = { id: 'main-mall', name: 'Main Mall', distance_m: null };

const toBoardStop = (s: NearbyStop): BoardStop => ({ id: s.id, name: s.name, distance_m: s.distance_m });

async function locate(ask: boolean) {
  let perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted && perm.canAskAgain && ask) perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) return { coords: null, origin: { kind: 'no-permission', canAsk: perm.canAskAgain } as Origin };
  try {
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 60_000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { coords: pos.coords, origin: null };
  } catch {
    return { coords: null, origin: { kind: 'no-location' } as Origin };
  }
}

async function pickStops(ask: boolean): Promise<{ stops: BoardStop[]; origin: Origin }> {
  const { coords, origin } = await locate(ask);
  if (!coords) return { stops: [DEMO_STOP], origin: origin ?? { kind: 'no-location' } };

  const { latitude: lat, longitude: lon } = coords;
  const near = await api.nearbyStops(lat, lon, WALKING_RADIUS_M, MAX_STOPS);
  if (near.length > 0) return { stops: near.map(toBoardStop), origin: { kind: 'nearby' } };

  const nearest = await api.nearbyStops(lat, lon, 50_000, 1);
  if (nearest.length > 0) {
    return { stops: nearest.map(toBoardStop), origin: { kind: 'far', distance_m: nearest[0].distance_m } };
  }
  return { stops: [DEMO_STOP], origin: { kind: 'outside' } };
}

/** Offline version of pickStops: nearest stops from saved route data and the phone's GPS. */
async function pickStopsOffline(routes: RouteDetail[]): Promise<{ stops: BoardStop[]; origin: Origin }> {
  const { coords, origin } = await locate(false);
  const all = new Map(routes.flatMap((r) => r.stops).map((s) => [s.stop_id, s]));
  if (!coords) return { stops: [DEMO_STOP], origin: origin ?? { kind: 'no-location' } };
  const byDistance = [...all.values()]
    .map((s) => ({ id: s.stop_id, name: s.name, distance_m: haversineM(coords.latitude, coords.longitude, s.lat, s.lon) }))
    .sort((a, b) => a.distance_m - b.distance_m);
  const near = byDistance.filter((s) => s.distance_m <= WALKING_RADIUS_M).slice(0, MAX_STOPS);
  if (near.length > 0) return { stops: near, origin: { kind: 'nearby' } };
  const nearest = byDistance[0];
  if (nearest && nearest.distance_m <= 50_000) return { stops: [nearest], origin: { kind: 'far', distance_m: nearest.distance_m } };
  return { stops: [DEMO_STOP], origin: { kind: 'outside' } };
}

const offlineBoards = (routes: RouteDetail[], stops: BoardStop[]) =>
  stops.map((stop) => ({ stop, departures: scheduledDepartures(routes, stop.id, Date.now(), DEPARTURES_PER_STOP) }));

const fetchBoards = (stops: BoardStop[]) =>
  Promise.all(
    stops.map(async (stop) => ({ stop, departures: (await api.departures(stop.id, DEPARTURES_PER_STOP)).departures })),
  );

/**
 * The home screen's data: the stops nearest the rider and the next buses at each.
 * Departures refresh every 20 s while the screen is focused; stops are re-picked from GPS
 * on pull-to-refresh and whenever the app returns to the foreground.
 */
export function useNearbyDepartures() {
  const [state, setState] = useState<State>({
    status: 'loading',
    boards: [],
    origin: null,
    updatedAt: null,
    offline: false,
  });
  const stopsRef = useRef<BoardStop[]>([]);

  const reload = useCallback(async (askPermission = false) => {
    setState((s) => ({ ...s, status: 'loading' }));
    try {
      const { stops, origin } = await pickStops(askPermission);
      stopsRef.current = stops;
      const boards = await fetchBoards(stops);
      setState({ status: 'ready', boards, origin, updatedAt: Date.now(), offline: false });
      refreshRoutesCache(); // keep the offline timetable fresh
    } catch (e) {
      const routes = await cachedRoutes();
      if (!routes) {
        setState((s) => ({ ...s, status: 'error', message: (e as Error).message }));
        return;
      }
      const { stops, origin } = await pickStopsOffline(routes);
      stopsRef.current = stops;
      setState({ status: 'ready', boards: offlineBoards(routes, stops), origin, updatedAt: Date.now(), offline: true });
    }
  }, []);

  const refreshDepartures = useCallback(async () => {
    if (stopsRef.current.length === 0) return;
    try {
      const boards = await fetchBoards(stopsRef.current);
      setState((s) => ({ ...s, status: 'ready', boards, updatedAt: Date.now(), offline: false }));
    } catch {
      // Lost the connection: switch these stops to the saved timetable; the next tick tries again.
      const routes = await cachedRoutes();
      if (routes) {
        const boards = offlineBoards(routes, stopsRef.current);
        setState((s) => ({ ...s, status: 'ready', boards, updatedAt: Date.now(), offline: true }));
      }
    }
  }, []);

  useEffect(() => {
    reload(true);
  }, [reload]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') reload();
    });
    return () => sub.remove();
  }, [reload]);

  useFocusEffect(
    useCallback(() => {
      const t = setInterval(refreshDepartures, REFRESH_MS);
      return () => clearInterval(t);
    }, [refreshDepartures]),
  );

  return { ...state, reload };
}
