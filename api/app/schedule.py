"""Scheduled departures from the sample timetable."""

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .models import Route, RouteStop, Trip

TZ = ZoneInfo("Africa/Gaborone")


@dataclass
class Departure:
    route: Route
    trip: Trip
    headsign: str
    scheduled: datetime


def now_local() -> datetime:
    return datetime.now(TZ)


def departures_for_stop(db: Session, stop_id: str, after: datetime, limit: int) -> list[Departure]:
    route_stops = db.scalars(
        select(RouteStop)
        .where(RouteStop.stop_id == stop_id)
        .options(
            selectinload(RouteStop.route).selectinload(Route.route_stops).selectinload(RouteStop.stop),
            selectinload(RouteStop.route).selectinload(Route.trips),
        )
    ).all()

    out: list[Departure] = []
    for rs in route_stops:
        route = rs.route
        first, last = route.route_stops[0], route.route_stops[-1]
        for trip in route.trips:
            if trip.direction == "outbound":
                if rs.seq == last.seq:
                    continue  # buses terminate here, so no departure
                offset, headsign = rs.offset_min, last.stop.name
            else:
                if rs.seq == first.seq:
                    continue
                offset, headsign = last.offset_min - rs.offset_min, first.stop.name
            # Today and tomorrow, so late-evening queries still show the next morning's buses.
            for day in (after.date(), after.date() + timedelta(days=1)):
                t = _at(day, trip, offset)
                if t >= after:
                    out.append(Departure(route, trip, headsign, t))
    out.sort(key=lambda d: d.scheduled)
    return out[:limit]


LATE_GRACE = timedelta(minutes=10)


def next_trip(route: Route, direction: str, now: datetime) -> tuple[Trip, datetime]:
    """The next scheduled run in `direction`, departing its first stop at or after now (up to 10 min late)."""
    candidates = [
        (start, trip)
        for day in (now.date(), now.date() + timedelta(days=1))
        for trip in route.trips
        if trip.direction == direction and (start := _at(day, trip, 0)) >= now - LATE_GRACE
    ]
    start, trip = min(candidates, key=lambda c: c[0])
    return trip, start


def _at(day: date, trip: Trip, offset_min: float) -> datetime:
    return datetime.combine(day, trip.start_time, tzinfo=TZ) + timedelta(minutes=offset_min)
