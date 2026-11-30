"""Moves 4 fake buses (2 per route, starting at opposite ends) along the real route lines and POSTs
their positions to /driver/positions every 3 s — the same endpoint the driver app uses, so the backend
treats fake and real buses identically.

  ~30-40 km/h with small random speed changes, half speed approaching a stop,
  20-30 s dwell at each stop, reverse at the end of the route.

Env vars: API_URL (default http://localhost:8000), TICK_SECONDS (3), SPEEDUP (1; e.g. 5 for a demo).
Route lines and timetable come from the API, so the seed files stay the single source of truth.
"""

import logging
import math
import os
import random
import time
from dataclasses import dataclass, field
from datetime import datetime
from zoneinfo import ZoneInfo

import httpx
from shapely.geometry import LineString, Point

TZ = ZoneInfo("Africa/Gaborone")
MIN_KMH, MAX_KMH = 30.0, 40.0
SPEED_JITTER_KMH = 3.0  # max change per tick
APPROACH_M = 150.0  # slow down this close to a stop
APPROACH_FACTOR = 0.5
SNAP_M = 1.0  # arriving within this of a stop counts as at the stop
DWELL_S = (20.0, 30.0)

log = logging.getLogger("simulator")

# --- local metric projection (same as api/app/geo.py; duplicated so the simulator deploys on its own) ---
_LAT0 = -24.65
_M_PER_DEG_LAT = 110_574.0
_M_PER_DEG_LON = 111_320.0 * math.cos(math.radians(_LAT0))


def to_xy(lon: float, lat: float) -> tuple[float, float]:
    return lon * _M_PER_DEG_LON, lat * _M_PER_DEG_LAT


def to_lonlat(x: float, y: float) -> tuple[float, float]:
    return x / _M_PER_DEG_LON, y / _M_PER_DEG_LAT


@dataclass
class RouteInfo:
    id: str
    line_m: LineString
    stop_dists: list[float]  # sorted, metres along the line
    headway_min: int
    first: str  # "HH:MM"
    last: str

    @classmethod
    def from_api(cls, detail: dict) -> "RouteInfo":
        line = LineString([to_xy(lon, lat) for lon, lat in detail["geometry"]["coordinates"]])
        dists = sorted(line.project(Point(to_xy(s["lon"], s["lat"]))) for s in detail["stops"])
        tt = detail["timetable"]
        return cls(
            detail["id"],
            line,
            dists,
            tt["headway_min"],
            tt["first_departure"],
            tt["last_departure"],
        )

    def trip_id(self, direction: str, departed: datetime) -> str:
        """ID of the scheduled run closest to when the bus left its terminus, so the API can match it
        to the timetable (e.g. phakalane-gamecity-out-1630)."""
        first, last = _minutes(self.first), _minutes(self.last)
        local = departed.astimezone(TZ)
        now_min = local.hour * 60 + local.minute + local.second / 60
        k = round((now_min - first) / self.headway_min)
        k = max(0, min(k, (last - first) // self.headway_min))
        slot = first + k * self.headway_min
        code = "out" if direction == "outbound" else "in"
        return f"{self.id}-{code}-{slot // 60:02d}{slot % 60:02d}"


def _minutes(hhmm: str) -> int:
    return int(hhmm[:2]) * 60 + int(hhmm[3:])


@dataclass
class SimBus:
    vehicle_id: str
    route: RouteInfo
    direction: str  # "outbound" (increasing distance) | "inbound"
    dist: float
    trip_id: str
    speed_kmh: float = field(default=35.0)
    dwell_left: float = 0.0

    @property
    def moving_kmh(self) -> float:
        return 0.0 if self.dwell_left > 0 else self.speed_kmh

    def next_stop(self) -> float | None:
        if self.direction == "outbound":
            return next((d for d in self.route.stop_dists if d > self.dist + 0.5), None)
        return next((d for d in reversed(self.route.stop_dists) if d < self.dist - 0.5), None)

    def step(self, dt: float, rng: random.Random, now: datetime) -> None:
        if self.dwell_left > 0:
            self.dwell_left -= dt
            return
        target = self.next_stop()
        if target is None:  # at the terminus: turn around and start the next run
            self.direction = "inbound" if self.direction == "outbound" else "outbound"
            self.trip_id = self.route.trip_id(self.direction, now)
            return
        self.speed_kmh = min(
            max(
                self.speed_kmh + rng.uniform(-SPEED_JITTER_KMH, SPEED_JITTER_KMH),
                MIN_KMH,
            ),
            MAX_KMH,
        )
        gap = abs(target - self.dist)
        kmh = self.speed_kmh * (APPROACH_FACTOR if gap < APPROACH_M else 1.0)
        move = kmh / 3.6 * dt
        if move >= gap - SNAP_M:
            self.dist = target
            self.dwell_left = rng.uniform(*DWELL_S)
        else:
            self.dist += move if self.direction == "outbound" else -move

    def position(self, now: datetime) -> dict:
        p = self.route.line_m.interpolate(self.dist)
        lon, lat = to_lonlat(p.x, p.y)
        return {
            "vehicle_id": self.vehicle_id,
            "trip_id": self.trip_id,
            "route_id": self.route.id,
            "direction": self.direction,
            "lat": round(lat, 6),
            "lon": round(lon, 6),
            "speed_kmh": round(self.moving_kmh, 1),
            "timestamp": now.isoformat(),
        }


def make_buses(routes: list[RouteInfo], now: datetime) -> list[SimBus]:
    buses = []
    for r in routes:
        start, end = r.stop_dists[0], r.stop_dists[-1]
        buses.append(SimBus(f"sim-{r.id}-1", r, "outbound", start, r.trip_id("outbound", now)))
        buses.append(SimBus(f"sim-{r.id}-2", r, "inbound", end, r.trip_id("inbound", now)))
    return buses


def load_routes(client: httpx.Client) -> list[RouteInfo]:
    """Waits for the API to come up (e.g. both services starting together on Railway)."""
    delay = 2.0
    while True:
        try:
            ids = [r["id"] for r in client.get("/routes").raise_for_status().json()]
            return [RouteInfo.from_api(client.get(f"/routes/{i}").raise_for_status().json()) for i in ids]
        except httpx.HTTPError as e:
            log.warning("API not ready (%s); retrying in %.0fs", e, delay)
            time.sleep(delay)
            delay = min(delay * 2, 30)


def run(api_url: str | None = None) -> None:
    api_url = (api_url or os.environ.get("API_URL", "http://localhost:8000")).rstrip("/")
    tick = float(os.environ.get("TICK_SECONDS", "3"))
    speedup = float(os.environ.get("SPEEDUP", "1"))
    rng = random.Random()

    with httpx.Client(base_url=api_url, timeout=5) as client:
        routes = load_routes(client)
        buses = make_buses(routes, datetime.now(TZ))
        log.info("Simulating %d buses on %d routes -> %s (tick %ss, speedup x%s)",
                 len(buses), len(routes), api_url, tick, speedup)  # fmt: skip
        try:
            while True:
                started = time.monotonic()
                now = datetime.now(TZ)
                for bus in buses:
                    bus.step(tick * speedup, rng, now)
                    try:
                        client.post("/driver/positions", json=bus.position(now)).raise_for_status()
                    except httpx.HTTPError as e:
                        log.warning("POST failed for %s: %s", bus.vehicle_id, e)  # API restarting; keep going
                time.sleep(max(0.0, tick - (time.monotonic() - started)))
        except KeyboardInterrupt:
            log.info("Stopping; removing simulated buses")
            for bus in buses:
                try:
                    client.delete(f"/driver/vehicles/{bus.vehicle_id}")
                except httpx.HTTPError:
                    pass


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)  # one line per POST is too noisy
    run()
