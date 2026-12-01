import { API_URL } from '@/lib/config';

// Mirrors api/app/schemas.py.
export type LngLat = [number, number];

export type RouteSummary = {
  id: string;
  name: string;
  color: string;
  length_m: number;
  stop_count: number;
};

export type RouteStop = {
  seq: number;
  stop_id: string;
  name: string;
  lat: number;
  lon: number;
  dist_m: number;
  offset_min: number;
};

export type RouteDetail = {
  id: string;
  name: string;
  color: string;
  length_m: number;
  geometry: { type: 'LineString'; coordinates: LngLat[] };
  stops: RouteStop[];
  timetable: { headway_min: number; first_departure: string; last_departure: string; note: string };
};

export type NearbyStop = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  distance_m: number;
  route_ids: string[];
};

export type Departure = {
  route_id: string;
  route_name: string;
  route_color: string;
  direction: 'outbound' | 'inbound';
  headsign: string;
  trip_id: string;
  time: string;
  minutes_away: number;
  source: 'scheduled' | 'live';
  vehicle_id: string | null;
};

export type StopDepartures = {
  stop: { id: string; name: string; lat: number; lon: number };
  departures: Departure[];
  note: string;
};

/** A bus on the live layer (api/app/schemas.py VehicleOut). Simulated and real buses look the same. */
export type Vehicle = {
  vehicle_id: string;
  trip_id: string;
  route_id: string;
  direction: 'outbound' | 'inbound';
  lat: number;
  lon: number;
  dist_along_m: number;
  speed_kmh: number | null;
  off_route: boolean;
  next_stop_id: string | null;
  next_stop_eta_s: number | null;
  reported_at: string;
};

/** Messages on WS /live/routes/{id}: a snapshot on connect, then one message per change. */
export type LiveMessage =
  | { type: 'snapshot'; route_id: string; vehicles: Vehicle[] }
  | { type: 'vehicle'; vehicle: Vehicle }
  | { type: 'removed'; vehicle_id: string };

export class ApiError extends Error {}

/** What the driver app sends (api/app/live.py Position); the simulator posts the same shape. */
export type PositionReport = {
  vehicle_id: string;
  trip_id: string;
  route_id: string;
  lat: number;
  lon: number;
  speed_kmh: number | null;
  direction: Vehicle['direction'];
  timestamp: string;
};

/** Why a trip ended. "arrived" is automatic; the rest are early ends the driver has to give. */
export type EndReason = 'arrived' | 'breakdown' | 'emergency' | 'diversion' | 'driver_unwell' | 'other' | 'unspecified';

/** The trip the system gives a bus (api/app/schemas.py Assignment). Drivers don't choose it. */
export type Assignment = {
  vehicle_id: string;
  route_id: string;
  route_name: string;
  route_color: string;
  direction: Vehicle['direction'];
  trip_id: string;
  origin: { id: string; name: string };
  destination: { id: string; name: string };
  scheduled_departure: string;
  distance_to_origin_m: number | null;
};

async function request<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(`Can't reach the server (${API_URL}).`);
  }
  if (!res.ok) throw new ApiError(`Server error ${res.status} for ${path}`);
  return (await res.json()) as T;
}

const get = <T>(path: string) => request<T>('GET', path);

export const api = {
  routes: () => get<RouteSummary[]>('/routes'),
  route: (id: string) => get<RouteDetail>(`/routes/${encodeURIComponent(id)}`),
  nearbyStops: (lat: number, lon: number, radiusM = 2000, limit = 5) =>
    get<NearbyStop[]>(`/stops/nearby?lat=${lat}&lon=${lon}&radius_m=${radiusM}&limit=${limit}`),
  departures: (stopId: string, limit = 10) =>
    get<StopDepartures>(`/stops/${encodeURIComponent(stopId)}/departures?limit=${limit}`),
  postPosition: (p: PositionReport) => request<{ ok: true; vehicle: Vehicle }>('POST', '/driver/positions', p),
  endTrip: (vehicleId: string, reason: EndReason) =>
    request<{ ok: true }>('DELETE', `/driver/vehicles/${encodeURIComponent(vehicleId)}?reason=${reason}`),
  assignment: (vehicleId: string, lat?: number, lon?: number) =>
    get<Assignment>(
      `/driver/assignment?vehicle_id=${encodeURIComponent(vehicleId)}${lat !== undefined && lon !== undefined ? `&lat=${lat}&lon=${lon}` : ''}`,
    ),
};
