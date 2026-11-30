"""In-memory latest position per vehicle (Redis in the full design).

Fake (simulator) and real (driver app) buses arrive through the same POST and are treated identically.
"""

import time
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime

from pydantic import BaseModel, Field

from .eta import OFF_ROUTE_M, Direction, RouteShape

SPEED_SMOOTHING = 0.3  # weight of the newest speed observation
MIN_MOVE_FOR_DIRECTION_M = 10.0


class Position(BaseModel):
    vehicle_id: str = Field(min_length=1, max_length=64)
    trip_id: str = Field(min_length=1, max_length=128)
    route_id: str
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    speed_kmh: float | None = Field(default=None, ge=0, le=150)
    direction: Direction | None = Field(
        default=None, description="Optional. Otherwise taken from the trip ID (-out-/-in-) or from movement."
    )
    timestamp: datetime


@dataclass
class VehicleState:
    vehicle_id: str
    trip_id: str
    route_id: str
    direction: Direction
    lat: float
    lon: float
    dist_m: float  # along the route line
    off_route_m: float
    speed_mps: float | None  # smoothed; None until known
    reported_at: datetime  # device timestamp (used for speed)
    received_at: float  # server monotonic clock (used for staleness, immune to phone clock skew)

    @property
    def off_route(self) -> bool:
        return self.off_route_m > OFF_ROUTE_M


class LiveStore:
    def __init__(self, stale_after_s: float = 90.0, clock: Callable[[], float] = time.monotonic):
        self.stale_after_s = stale_after_s
        self.clock = clock
        self.vehicles: dict[str, VehicleState] = {}

    def update(self, pos: Position, shape: RouteShape) -> VehicleState:
        dist, off = shape.locate(pos.lon, pos.lat)
        reported_at = _aware(pos.timestamp)
        prev = self.vehicles.get(pos.vehicle_id)
        if prev is not None and prev.route_id != pos.route_id:
            prev = None  # switched route: start fresh

        observed = None
        if pos.speed_kmh is not None:
            observed = pos.speed_kmh / 3.6
        elif prev is not None:
            dt = (reported_at - prev.reported_at).total_seconds()
            if dt >= 1:
                observed = abs(dist - prev.dist_m) / dt

        if observed is None:
            speed = prev.speed_mps if prev else None
        elif prev is None or prev.speed_mps is None:
            speed = observed
        else:
            speed = SPEED_SMOOTHING * observed + (1 - SPEED_SMOOTHING) * prev.speed_mps

        state = VehicleState(
            vehicle_id=pos.vehicle_id,
            trip_id=pos.trip_id,
            route_id=pos.route_id,
            direction=pos.direction or _direction(pos.trip_id, prev, dist),
            lat=pos.lat,
            lon=pos.lon,
            dist_m=dist,
            off_route_m=off,
            speed_mps=speed,
            reported_at=reported_at,
            received_at=self.clock(),
        )
        self.vehicles[pos.vehicle_id] = state
        return state

    def remove(self, vehicle_id: str) -> VehicleState | None:
        return self.vehicles.pop(vehicle_id, None)

    def prune(self) -> list[VehicleState]:
        """Drop vehicles that stopped reporting; returns what was removed."""
        stale = [v for v in self.vehicles.values() if not self._fresh(v)]
        for v in stale:
            del self.vehicles[v.vehicle_id]
        return stale

    def on_route(self, route_id: str) -> list[VehicleState]:
        return [v for v in self.vehicles.values() if v.route_id == route_id and self._fresh(v)]

    def count(self) -> int:
        return sum(1 for v in self.vehicles.values() if self._fresh(v))

    def clear(self) -> None:
        self.vehicles.clear()

    def _fresh(self, v: VehicleState) -> bool:
        return self.clock() - v.received_at <= self.stale_after_s


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


def _direction(trip_id: str, prev: VehicleState | None, dist: float) -> Direction:
    if "-out-" in trip_id:
        return "outbound"
    if "-in-" in trip_id:
        return "inbound"
    if prev is not None:
        moved = dist - prev.dist_m
        if abs(moved) >= MIN_MOVE_FOR_DIRECTION_M:
            return "outbound" if moved > 0 else "inbound"
        return prev.direction
    return "outbound"
