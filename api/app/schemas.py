from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel

TIMETABLE_NOTE = "Sample timetable — TANA has not published one. Bus positions are simulated."


class RouteSummary(BaseModel):
    id: str
    name: str
    color: str
    length_m: float
    stop_count: int


class RouteStopOut(BaseModel):
    seq: int
    stop_id: str
    name: str
    lat: float
    lon: float
    dist_m: float
    offset_min: float


class TimetableSummary(BaseModel):
    headway_min: int
    first_departure: str
    last_departure: str
    note: str = TIMETABLE_NOTE


class RouteDetail(BaseModel):
    id: str
    name: str
    color: str
    length_m: float
    geometry: dict[str, Any]  # GeoJSON LineString
    stops: list[RouteStopOut]
    timetable: TimetableSummary


class NearbyStop(BaseModel):
    id: str
    name: str
    lat: float
    lon: float
    distance_m: float
    route_ids: list[str]


class StopOut(BaseModel):
    id: str
    name: str
    lat: float
    lon: float


class DepartureOut(BaseModel):
    route_id: str
    route_name: str
    route_color: str
    direction: Literal["outbound", "inbound"]
    headsign: str
    trip_id: str
    time: datetime  # timetable time when scheduled, predicted arrival when live
    minutes_away: int
    source: Literal["scheduled", "live"]
    vehicle_id: str | None = None  # set when live


class VehicleOut(BaseModel):
    vehicle_id: str
    trip_id: str
    route_id: str
    direction: Literal["outbound", "inbound"]
    lat: float
    lon: float
    dist_along_m: float
    speed_kmh: float | None
    off_route: bool
    next_stop_id: str | None
    next_stop_eta_s: float | None
    reported_at: datetime


class LiveSnapshot(BaseModel):
    route_id: str
    vehicles: list[VehicleOut]


class StopDepartures(BaseModel):
    stop: StopOut
    departures: list[DepartureOut]
    note: str = TIMETABLE_NOTE


EndReason = Literal["arrived", "breakdown", "emergency", "diversion", "driver_unwell", "other", "unspecified"]


class StopRef(BaseModel):
    id: str
    name: str


class Assignment(BaseModel):
    """The trip a bus is given: route, direction and scheduled run are set by the system, not the driver."""

    vehicle_id: str
    route_id: str
    route_name: str
    route_color: str
    direction: Literal["outbound", "inbound"]
    trip_id: str
    origin: StopRef
    destination: StopRef
    scheduled_departure: datetime
    distance_to_origin_m: float | None
