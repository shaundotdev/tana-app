import type { RouteDetail, RouteStop, Vehicle } from '@/lib/api';

// Mirrors api/app/eta.py so the route screen's ETAs match the server's departures.
const DEFAULT_SPEED_KMH = 25;
const MIN_SPEED_KMH = 12;
const MAX_SPEED_KMH = 60;
const DWELL_S = 30;
const AT_STOP_M = 25;

export type Direction = Vehicle['direction'];

/** Metres from the bus to the stop in its direction of travel (negative = already passed). */
function ahead(v: Vehicle, stop: RouteStop) {
  const delta = stop.dist_m - v.dist_along_m;
  return v.direction === 'outbound' ? delta : -delta;
}

/** Seconds from the bus's last report until it reaches `stop`, or null if it has passed it. */
export function etaSeconds(route: RouteDetail, v: Vehicle, stop: RouteStop): number | null {
  const a = ahead(v, stop);
  if (a < -AT_STOP_M) return null;
  const between = route.stops.filter((s) => {
    const x = ahead(v, s);
    return x > AT_STOP_M && x < a;
  }).length;
  const kmh =
    v.speed_kmh === null ? DEFAULT_SPEED_KMH : Math.min(Math.max(v.speed_kmh, MIN_SPEED_KMH), MAX_SPEED_KMH);
  return Math.max(a, 0) / (kmh / 3.6) + between * DWELL_S;
}

/** The soonest live bus heading to `stop` in `direction`, as seconds from `now`. */
export function nextLiveArrival(
  route: RouteDetail,
  vehicles: Vehicle[],
  stop: RouteStop,
  direction: Direction,
  now: number,
): { seconds: number; vehicle: Vehicle } | null {
  let best: { seconds: number; vehicle: Vehicle } | null = null;
  for (const v of vehicles) {
    if (v.route_id !== route.id || v.direction !== direction || v.off_route) continue;
    const eta = etaSeconds(route, v, stop);
    if (eta === null) continue;
    const seconds = Math.max(0, eta - (now - Date.parse(v.reported_at)) / 1000);
    if (!best || seconds < best.seconds) best = { seconds, vehicle: v };
  }
  return best;
}

/** Stops in the order a bus travelling in `direction` reaches them. */
export function stopsInDirection(route: RouteDetail, direction: Direction) {
  return direction === 'outbound' ? route.stops : [...route.stops].reverse();
}

export function headsign(route: RouteDetail, direction: Direction) {
  const stops = route.stops;
  return direction === 'outbound' ? stops[stops.length - 1]?.name : stops[0]?.name;
}
