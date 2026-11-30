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
    scheduled_time: datetime
    minutes_away: int
    source: Literal["scheduled", "live"] = "scheduled"  # "live" arrives on day 3


class StopDepartures(BaseModel):
    stop: StopOut
    departures: list[DepartureOut]
    note: str = TIMETABLE_NOTE
