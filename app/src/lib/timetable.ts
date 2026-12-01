import type { Departure, RouteDetail } from '@/lib/api';

// Mirrors api/app/seeding.py + schedule.py, so the app can show the timetable offline.
// A trip leaves each end of a route every headway from first to last departure; a stop's time is
// the trip start plus its offset (counted from the far end for inbound trips).

const GABORONE_OFFSET_MS = 2 * 3_600_000; // Africa/Gaborone is UTC+2 all year (no daylight saving)
const DAY_MS = 86_400_000;

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const pad = (n: number) => String(n).padStart(2, '0');

/** ISO time in Gaborone local time, the same shape the API sends ("2026-12-01T06:14:00+02:00"). */
function gaboroneIso(ms: number) {
  return `${new Date(ms + GABORONE_OFFSET_MS).toISOString().slice(0, 19)}+02:00`;
}

/** Scheduled departures at a stop from cached route data, soonest first (today and tomorrow). */
export function scheduledDepartures(routes: RouteDetail[], stopId: string, now: number, limit: number): Departure[] {
  const local = new Date(now + GABORONE_OFFSET_MS);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - GABORONE_OFFSET_MS;
  const out: Departure[] = [];

  for (const r of routes) {
    const i = r.stops.findIndex((s) => s.stop_id === stopId);
    if (i < 0) continue;
    const stop = r.stops[i];
    const first = r.stops[0];
    const last = r.stops[r.stops.length - 1];
    // Buses end their trip at a terminus, so there's no departure from it in that direction.
    const legs = [
      ...(i < r.stops.length - 1
        ? [{ direction: 'outbound' as const, code: 'out', offset: stop.offset_min, headsign: last.name }]
        : []),
      ...(i > 0 ? [{ direction: 'inbound' as const, code: 'in', offset: last.offset_min - stop.offset_min, headsign: first.name }] : []),
    ];
    const start = minutesOf(r.timetable.first_departure);
    const end = minutesOf(r.timetable.last_departure);

    for (const day of [0, 1]) {
      for (let t = start; t <= end; t += r.timetable.headway_min) {
        for (const leg of legs) {
          const ms = midnight + day * DAY_MS + (t + leg.offset) * 60_000;
          if (ms < now) continue;
          out.push({
            route_id: r.id,
            route_name: r.name,
            route_color: r.color,
            direction: leg.direction,
            headsign: leg.headsign,
            trip_id: `${r.id}-${leg.code}-${pad(Math.floor(t / 60))}${pad(t % 60)}`,
            time: gaboroneIso(ms),
            minutes_away: Math.ceil((ms - now) / 60_000),
            source: 'scheduled',
            vehicle_id: null,
          });
        }
      }
    }
  }
  return out.sort((a, b) => Date.parse(a.time) - Date.parse(b.time)).slice(0, limit);
}
