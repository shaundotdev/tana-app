# Day 3: in-memory latest position per vehicle (Redis in the full design).
from datetime import datetime

from pydantic import BaseModel


class Position(BaseModel):
    vehicle_id: str
    trip_id: str
    route_id: str
    lat: float
    lon: float
    speed_kmh: float | None = None
    timestamp: datetime


latest_positions: dict[str, Position] = {}
