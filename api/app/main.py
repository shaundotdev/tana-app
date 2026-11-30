import json
import math
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .db import get_db
from .geo import haversine_m
from .live import Position, latest_positions
from .models import Route, RouteStop, Stop
from .schedule import TZ, departures_for_stop, now_local
from .schemas import (
    DepartureOut,
    NearbyStop,
    RouteDetail,
    RouteStopOut,
    RouteSummary,
    StopDepartures,
    StopOut,
    TimetableSummary,
)
from .seeding import seed


@asynccontextmanager
async def lifespan(_: FastAPI):
    seed()  # creates tables and seeds an empty database; no-op otherwise
    yield


app = FastAPI(title="TANA Bus Concept API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

Db = Annotated[Session, Depends(get_db)]


@app.get("/health")
def health():
    return {"ok": True, "live_vehicles": len(latest_positions)}


@app.get("/routes", response_model=list[RouteSummary])
def list_routes(db: Db):
    routes = db.scalars(select(Route).options(selectinload(Route.route_stops)).order_by(Route.name)).all()
    return [
        RouteSummary(id=r.id, name=r.name, color=r.color, length_m=r.length_m, stop_count=len(r.route_stops))
        for r in routes
    ]


@app.get("/routes/{route_id}", response_model=RouteDetail)
def get_route(route_id: str, db: Db):
    route = db.scalar(
        select(Route)
        .where(Route.id == route_id)
        .options(selectinload(Route.route_stops).selectinload(RouteStop.stop))
    )
    if route is None:
        raise HTTPException(404, f"Route {route_id!r} not found")
    return RouteDetail(
        id=route.id,
        name=route.name,
        color=route.color,
        length_m=route.length_m,
        geometry=json.loads(route.geometry),
        stops=[
            RouteStopOut(
                seq=rs.seq,
                stop_id=rs.stop_id,
                name=rs.stop.name,
                lat=rs.stop.lat,
                lon=rs.stop.lon,
                dist_m=rs.dist_m,
                offset_min=rs.offset_min,
            )
            for rs in route.route_stops
        ],
        timetable=TimetableSummary(
            headway_min=route.headway_min,
            first_departure=route.first_departure.strftime("%H:%M"),
            last_departure=route.last_departure.strftime("%H:%M"),
        ),
    )


@app.get("/stops/nearby", response_model=list[NearbyStop])
def nearby_stops(
    db: Db,
    lat: Annotated[float, Query(ge=-90, le=90)],
    lon: Annotated[float, Query(ge=-180, le=180)],
    radius_m: Annotated[float, Query(gt=0, le=50_000)] = 2_000,
    limit: Annotated[int, Query(ge=1, le=50)] = 5,
):
    # A few dozen stops: a linear scan is fine until PostGIS arrives.
    stops = db.scalars(select(Stop).options(selectinload(Stop.route_stops))).all()
    found = []
    for s in stops:
        d = haversine_m(lat, lon, s.lat, s.lon)
        if d <= radius_m:
            route_ids = sorted({rs.route_id for rs in s.route_stops})
            found.append(NearbyStop(id=s.id, name=s.name, lat=s.lat, lon=s.lon, distance_m=round(d, 1), route_ids=route_ids))
    found.sort(key=lambda s: s.distance_m)
    return found[:limit]


@app.get("/stops/{stop_id}/departures", response_model=StopDepartures)
def stop_departures(
    stop_id: str,
    db: Db,
    limit: Annotated[int, Query(ge=1, le=50)] = 10,
    at: Annotated[datetime | None, Query(description="Pretend 'now' (ISO 8601). Defaults to the current time in Gaborone.")] = None,
):
    stop = db.get(Stop, stop_id)
    if stop is None:
        raise HTTPException(404, f"Stop {stop_id!r} not found")
    now = now_local() if at is None else (at.replace(tzinfo=TZ) if at.tzinfo is None else at.astimezone(TZ))
    deps = departures_for_stop(db, stop_id, now, limit)
    return StopDepartures(
        stop=StopOut(id=stop.id, name=stop.name, lat=stop.lat, lon=stop.lon),
        departures=[
            DepartureOut(
                route_id=d.route.id,
                route_name=d.route.name,
                route_color=d.route.color,
                direction=d.trip.direction,
                headsign=d.headsign,
                trip_id=d.trip.id,
                scheduled_time=d.scheduled,
                minutes_away=math.ceil((d.scheduled - now).total_seconds() / 60),
            )
            for d in deps
        ],
    )


# Day 3: WS /live/routes/{id}


@app.post("/driver/positions")
def post_position(pos: Position):
    """Shared by the simulator and the driver app, so fake and real buses are treated the same."""
    latest_positions[pos.vehicle_id] = pos
    return {"ok": True}
