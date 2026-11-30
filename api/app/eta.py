"""Live ETAs: distance left along the route line / the bus's recent speed (Shapely, no PostGIS)."""

import json
from dataclasses import dataclass
from typing import Literal

from shapely.geometry import LineString, Point
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .geo import line_in_metres, to_xy
from .models import Route, RouteStop

Direction = Literal["outbound", "inbound"]

DEFAULT_SPEED_KMH = 25.0  # used until we've seen a bus move; matches avg_speed_kmh in seed/timetable.json
MIN_SPEED_KMH = 12.0  # floor so a bus waiting at a stop doesn't get an ETA of "forever"
MAX_SPEED_KMH = 60.0
DWELL_S = 30.0  # added for each stop between the bus and the target stop
AT_STOP_M = 25.0  # a bus this close to a stop counts as "at" it (not yet passed)
OFF_ROUTE_M = 500.0  # further than this from the line and we stop trusting it for ETAs


@dataclass(frozen=True)
class ShapeStop:
    seq: int
    stop_id: str
    name: str
    dist_m: float  # distance from the start of the route line


@dataclass
class RouteShape:
    id: str
    name: str
    color: str
    headway_min: int
    line_m: LineString
    stops: list[ShapeStop]

    def locate(self, lon: float, lat: float) -> tuple[float, float]:
        """(distance along the line, distance off the line), both in metres."""
        p = Point(to_xy(lon, lat))
        return self.line_m.project(p), self.line_m.distance(p)

    def stop(self, stop_id: str) -> ShapeStop | None:
        return next((s for s in self.stops if s.stop_id == stop_id), None)

    def terminus(self, direction: Direction) -> ShapeStop:
        return self.stops[-1] if direction == "outbound" else self.stops[0]

    def next_stop(self, direction: Direction, bus_dist: float) -> ShapeStop | None:
        ordered = self.stops if direction == "outbound" else list(reversed(self.stops))
        return next((s for s in ordered if _ahead(direction, bus_dist, s) > -AT_STOP_M), None)


def load_shapes(db: Session) -> dict[str, RouteShape]:
    routes = db.scalars(select(Route).options(selectinload(Route.route_stops).selectinload(RouteStop.stop))).all()
    shapes = {}
    for r in routes:
        line = line_in_metres(json.loads(r.geometry)["coordinates"])
        stops = [
            ShapeStop(rs.seq, rs.stop_id, rs.stop.name, line.project(Point(to_xy(rs.stop.lon, rs.stop.lat))))
            for rs in r.route_stops
        ]
        shapes[r.id] = RouteShape(r.id, r.name, r.color, r.headway_min, line, stops)
    return shapes


def effective_speed_mps(observed_mps: float | None) -> float:
    if observed_mps is None:
        return DEFAULT_SPEED_KMH / 3.6
    return min(max(observed_mps * 3.6, MIN_SPEED_KMH), MAX_SPEED_KMH) / 3.6


def eta_seconds(
    shape: RouteShape, direction: Direction, bus_dist: float, speed_mps: float | None, stop: ShapeStop
) -> float | None:
    """Seconds until the bus reaches `stop`, or None if it has already passed it."""
    ahead = _ahead(direction, bus_dist, stop)
    if ahead < -AT_STOP_M:
        return None
    stops_between = sum(1 for s in shape.stops if AT_STOP_M < _ahead(direction, bus_dist, s) < ahead)
    return max(ahead, 0.0) / effective_speed_mps(speed_mps) + stops_between * DWELL_S


def _ahead(direction: Direction, bus_dist: float, stop: ShapeStop) -> float:
    """Metres from the bus to the stop in the direction of travel (negative = behind)."""
    delta = stop.dist_m - bus_dist
    return delta if direction == "outbound" else -delta
