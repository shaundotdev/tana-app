import asyncio
import json
import logging
import math
import zlib
from contextlib import asynccontextmanager, suppress
from datetime import datetime, timedelta
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .db import SessionLocal, get_db
from .embedded_sim import start_if_enabled
from .eta import RouteShape, eta_seconds, load_shapes
from .geo import haversine_m
from .live import LiveStore, Position, VehicleState
from .models import Route, RouteStop, Stop
from .schedule import TZ, departures_for_stop, next_trip, now_local
from .schemas import (
    Assignment,
    DepartureOut,
    EndReason,
    LiveSnapshot,
    NearbyStop,
    RouteDetail,
    RouteStopOut,
    RouteSummary,
    StopDepartures,
    StopOut,
    StopRef,
    TimetableSummary,
    VehicleOut,
)
from .seeding import seed
from .ws import LiveHub

PRUNE_EVERY_S = 10

# Audit trail of trip endings (Render keeps these in the service logs). Python prints nothing below
# WARNING unless configured, so this logger gets its own handler.
trip_log = logging.getLogger("tana.trips")
trip_log.setLevel(logging.INFO)
if not trip_log.handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(logging.Formatter("%(asctime)s %(name)s %(message)s"))
    trip_log.addHandler(_handler)

store = LiveStore()
hub = LiveHub()
shapes: dict[str, RouteShape] = {}


async def _prune_loop() -> None:
    while True:
        await asyncio.sleep(PRUNE_EVERY_S)
        for v in store.prune():
            await hub.broadcast(v.route_id, {"type": "removed", "vehicle_id": v.vehicle_id})


@asynccontextmanager
async def lifespan(_: FastAPI):
    seed()  # creates tables and seeds an empty database; no-op otherwise
    with SessionLocal() as db:
        shapes.clear()
        shapes.update(load_shapes(db))
    task = asyncio.create_task(_prune_loop())
    start_if_enabled()
    yield
    task.cancel()
    with suppress(asyncio.CancelledError):
        await task


app = FastAPI(title="TANA Bus Concept API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

Db = Annotated[Session, Depends(get_db)]


@app.get("/health")
def health():
    return {"ok": True, "live_vehicles": store.count()}


# ---------- Routes and stops ----------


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
        select(Route).where(Route.id == route_id).options(selectinload(Route.route_stops).selectinload(RouteStop.stop))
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
            found.append(
                NearbyStop(id=s.id, name=s.name, lat=s.lat, lon=s.lon, distance_m=round(d, 1), route_ids=route_ids)
            )
    found.sort(key=lambda s: s.distance_m)
    return found[:limit]


@app.get("/stops/{stop_id}/departures", response_model=StopDepartures)
def stop_departures(
    stop_id: str,
    db: Db,
    limit: Annotated[int, Query(ge=1, le=50)] = 10,
    at: Annotated[
        datetime | None,
        Query(description="Pretend 'now' (ISO 8601) to see the timetable only. Defaults to now, with live buses."),
    ] = None,
):
    stop = db.get(Stop, stop_id)
    if stop is None:
        raise HTTPException(404, f"Stop {stop_id!r} not found")

    now = now_local() if at is None else (at.replace(tzinfo=TZ) if at.tzinfo is None else at.astimezone(TZ))
    live = _live_departures(stop_id, now) if at is None else []
    scheduled = [
        DepartureOut(
            route_id=d.route.id,
            route_name=d.route.name,
            route_color=d.route.color,
            direction=d.trip.direction,
            headsign=d.headsign,
            trip_id=d.trip.id,
            time=d.scheduled,
            minutes_away=math.ceil((d.scheduled - now).total_seconds() / 60),
            source="scheduled",
        )
        for d in departures_for_stop(db, stop_id, now, limit + len(live))
    ]
    _drop_scheduled_covered_by_live(scheduled, live)
    merged = sorted(live + scheduled, key=lambda d: d.time)[:limit]
    return StopDepartures(stop=StopOut(id=stop.id, name=stop.name, lat=stop.lat, lon=stop.lon), departures=merged)


def _live_departures(stop_id: str, now: datetime) -> list[DepartureOut]:
    out = []
    for shape in shapes.values():
        stop = shape.stop(stop_id)
        if stop is None:
            continue
        for v in store.on_route(shape.id):
            terminus = shape.terminus(v.direction)
            if v.off_route or stop.stop_id == terminus.stop_id:
                continue  # untrustworthy position, or the bus ends its trip here
            eta = eta_seconds(shape, v.direction, v.dist_m, v.speed_mps, stop)
            if eta is None:
                continue  # already passed this stop
            out.append(
                DepartureOut(
                    route_id=shape.id,
                    route_name=shape.name,
                    route_color=shape.color,
                    direction=v.direction,
                    headsign=terminus.name,
                    trip_id=v.trip_id,
                    time=now + timedelta(seconds=eta),
                    minutes_away=round(eta / 60),
                    source="live",
                    vehicle_id=v.vehicle_id,
                )
            )
    return out


def _drop_scheduled_covered_by_live(scheduled: list[DepartureOut], live: list[DepartureOut]) -> None:
    """A live bus *is* one of the scheduled runs, so don't list it twice. Match on trip ID, otherwise
    remove the closest scheduled run of the same route and direction within half a headway."""
    for lv in live:
        window_s = shapes[lv.route_id].headway_min * 60 / 2
        candidates = [
            s
            for s in scheduled
            if s.route_id == lv.route_id
            and s.direction == lv.direction
            and (s.trip_id == lv.trip_id or abs((s.time - lv.time).total_seconds()) <= window_s)
        ]
        if candidates:
            scheduled.remove(min(candidates, key=lambda s: abs((s.time - lv.time).total_seconds())))


# ---------- Live layer ----------


def _vehicle_out(v: VehicleState) -> VehicleOut:
    shape = shapes[v.route_id]
    nxt = shape.next_stop(v.direction, v.dist_m)
    return VehicleOut(
        vehicle_id=v.vehicle_id,
        trip_id=v.trip_id,
        route_id=v.route_id,
        direction=v.direction,
        lat=v.lat,
        lon=v.lon,
        dist_along_m=round(v.dist_m, 1),
        speed_kmh=None if v.speed_mps is None else round(v.speed_mps * 3.6, 1),
        off_route=v.off_route,
        next_stop_id=nxt.stop_id if nxt else None,
        next_stop_eta_s=None if nxt is None else round(eta_seconds(shape, v.direction, v.dist_m, v.speed_mps, nxt), 1),
        reported_at=v.reported_at,
    )


def _snapshot(route_id: str) -> LiveSnapshot:
    return LiveSnapshot(route_id=route_id, vehicles=[_vehicle_out(v) for v in store.on_route(route_id)])


@app.post("/driver/positions")
async def post_position(pos: Position):
    """Shared by the simulator and the driver app, so fake and real buses are treated the same."""
    shape = shapes.get(pos.route_id)
    if shape is None:
        raise HTTPException(404, f"Route {pos.route_id!r} not found")
    vehicle = _vehicle_out(store.update(pos, shape))
    await hub.broadcast(pos.route_id, {"type": "vehicle", "vehicle": vehicle.model_dump(mode="json")})
    return {"ok": True, "vehicle": vehicle}


@app.get("/driver/assignment", response_model=Assignment)
def driver_assignment(
    db: Db,
    vehicle_id: Annotated[str, Query(min_length=1, max_length=64)],
    lat: Annotated[float | None, Query(ge=-90, le=90)] = None,
    lon: Annotated[float | None, Query(ge=-180, le=180)] = None,
):
    """The trip this bus runs next, so drivers never pick a route or direction themselves.

    With a location: the next scheduled departure from the terminus nearest the bus (where it is
    parked), heading to the other end. Without one: a fixed roster slot for the vehicle ID.
    """
    routes = db.scalars(
        select(Route).options(
            selectinload(Route.route_stops).selectinload(RouteStop.stop), selectinload(Route.trips)
        )
    ).all()
    # Every terminus as a possible starting point: (route, direction, origin, destination).
    starts = []
    for r in sorted(routes, key=lambda r: r.id):
        first, last = r.route_stops[0], r.route_stops[-1]
        starts += [(r, "outbound", first, last), (r, "inbound", last, first)]
    if not starts:
        raise HTTPException(503, "No routes loaded")

    distance = None
    if lat is not None and lon is not None:
        route, direction, origin, dest = min(starts, key=lambda s: haversine_m(lat, lon, s[2].stop.lat, s[2].stop.lon))
        distance = round(haversine_m(lat, lon, origin.stop.lat, origin.stop.lon), 1)
    else:
        route, direction, origin, dest = starts[zlib.crc32(vehicle_id.encode()) % len(starts)]

    trip, departs = next_trip(route, direction, now_local())
    return Assignment(
        vehicle_id=vehicle_id,
        route_id=route.id,
        route_name=route.name,
        route_color=route.color,
        direction=direction,
        trip_id=trip.id,
        origin=StopRef(id=origin.stop.id, name=origin.stop.name),
        destination=StopRef(id=dest.stop.id, name=dest.stop.name),
        scheduled_departure=departs,
        distance_to_origin_m=distance,
    )


@app.delete("/driver/vehicles/{vehicle_id}")
async def end_trip(vehicle_id: str, reason: EndReason = "unspecified"):
    """Ends a trip: the bus disappears for riders right away instead of after going stale.

    `arrived` is sent automatically at the destination; anything else is an early end the driver
    had to justify, and is logged for the operator.
    """
    v = store.remove(vehicle_id)
    if v is None:
        raise HTTPException(404, f"Vehicle {vehicle_id!r} is not live")
    trip_log.info(
        "trip_ended vehicle=%s trip=%s route=%s direction=%s reason=%s early=%s",
        vehicle_id, v.trip_id, v.route_id, v.direction, reason, reason != "arrived",
    )  # fmt: skip
    await hub.broadcast(v.route_id, {"type": "removed", "vehicle_id": vehicle_id, "reason": reason})
    return {"ok": True, "reason": reason}


@app.get("/live/routes/{route_id}", response_model=LiveSnapshot)
def live_snapshot(route_id: str):
    """REST version of the WebSocket's first message (handy in /docs)."""
    if route_id not in shapes:
        raise HTTPException(404, f"Route {route_id!r} not found")
    return _snapshot(route_id)


@app.websocket("/live/routes/{route_id}")
async def live_route(ws: WebSocket, route_id: str):
    """Sends {"type": "snapshot"} on connect, then {"type": "vehicle"} / {"type": "removed"} as buses move."""
    if route_id not in shapes:
        await ws.close(code=4404)
        return
    await hub.connect(route_id, ws)
    try:
        await ws.send_json({"type": "snapshot", **_snapshot(route_id).model_dump(mode="json")})
        while True:
            await ws.receive_text()  # we don't expect messages; this just waits for the client to leave
    except WebSocketDisconnect:
        pass
    finally:
        hub.disconnect(route_id, ws)
