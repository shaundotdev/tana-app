"""Load seed/*.json into the database. Routes come from a file instead of an admin panel."""

import json
from datetime import datetime, time, timedelta
from pathlib import Path

from sqlalchemy import select

from .db import Base, SessionLocal, engine
from .geo import distance_along, line_in_metres
from .models import Route, RouteStop, Stop, Trip

SEED_DIR = Path(__file__).resolve().parent.parent / "seed"
DIRECTION_CODES = {"outbound": "out", "inbound": "in"}


def _hhmm(s: str) -> time:
    return datetime.strptime(s, "%H:%M").time()


def _load(name: str):
    return json.loads((SEED_DIR / name).read_text(encoding="utf-8"))


def seed(reset: bool = False) -> dict[str, int]:
    """Create tables and load seed data. Without reset, does nothing if routes already exist."""
    if reset:
        Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)

    with SessionLocal() as db:
        if db.scalar(select(Route.id).limit(1)) is not None:
            return {"skipped": 1}

        stops_data = _load("stops.json")
        routes_data = _load("routes.geojson")
        timetable = _load("timetable.json")

        stops = {s["id"]: Stop(id=s["id"], name=s["name"], lat=s["lat"], lon=s["lon"]) for s in stops_data}
        db.add_all(stops.values())

        n_trips = 0
        for feature in routes_data["features"]:
            props, coords = feature["properties"], feature["geometry"]["coordinates"]
            tt = timetable["routes"][props["id"]]
            line = line_in_metres(coords)
            route = Route(
                id=props["id"],
                name=props["name"],
                color=props["color"],
                geometry=json.dumps(feature["geometry"]),
                length_m=round(line.length, 1),
                headway_min=tt["headway_min"],
                first_departure=_hhmm(tt["first"]),
                last_departure=_hhmm(tt["last"]),
            )

            # Distance of each stop along the line; scheduled offset = travel time + dwell so far.
            m_per_min = tt["avg_speed_kmh"] * 1000 / 60
            dists = [distance_along(line, stops[sid].lon, stops[sid].lat) for sid in props["stop_ids"]]
            for seq, (sid, d) in enumerate(zip(props["stop_ids"], dists)):
                dist = d - dists[0]
                route.route_stops.append(
                    RouteStop(
                        seq=seq,
                        stop_id=sid,
                        dist_m=round(dist, 1),
                        offset_min=round(dist / m_per_min + seq * tt["dwell_min"], 1),
                    )
                )

            # A trip in each direction at every headway from first to last departure.
            t = datetime.combine(datetime.min, route.first_departure)
            end = datetime.combine(datetime.min, route.last_departure)
            while t <= end:
                for direction, code in DIRECTION_CODES.items():
                    route.trips.append(Trip(id=f"{route.id}-{code}-{t:%H%M}", direction=direction, start_time=t.time()))
                    n_trips += 1
                t += timedelta(minutes=route.headway_min)

            db.add(route)
        db.commit()
        return {"routes": len(routes_data["features"]), "stops": len(stops), "trips": n_trips}
