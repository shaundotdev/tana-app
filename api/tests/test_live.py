from datetime import UTC, datetime, timedelta

import pytest

from app import main
from app.live import LiveStore, Position

ROUTE = "phakalane-gamecity"
# Halfway between the Phakalane and Sebele stops on the placeholder line.
BETWEEN_PHAKALANE_AND_SEBELE = (-24.575, 25.955)
NEAR_SEBELE = (-24.585, 25.945)


@pytest.fixture(autouse=True)
def clear_live():
    main.store.clear()
    yield
    main.store.clear()


def post(client, lat, lon, ts=None, **kw):
    body = {
        "vehicle_id": kw.pop("vehicle_id", "bus-1"),
        "trip_id": kw.pop("trip_id", f"{ROUTE}-out-0800"),
        "route_id": kw.pop("route_id", ROUTE),
        "lat": lat,
        "lon": lon,
        "timestamp": (ts or datetime.now(UTC)).isoformat(),
        **kw,
    }
    return client.post("/driver/positions", json=body)


def live_deps(client, stop_id):
    deps = client.get(f"/stops/{stop_id}/departures", params={"limit": 20}).json()["departures"]
    return [d for d in deps if d["source"] == "live"]


def test_live_eta_for_stop_ahead(client):
    r = post(client, *BETWEEN_PHAKALANE_AND_SEBELE, speed_kmh=30)
    assert r.status_code == 200
    v = r.json()["vehicle"]
    assert v["direction"] == "outbound" and v["next_stop_id"] == "sebele" and not v["off_route"]

    live = live_deps(client, "broadhurst")
    assert len(live) == 1 and live[0]["vehicle_id"] == "bus-1" and live[0]["headsign"] == "Game City"
    # ~7.6 km at 30 km/h plus one 30 s stop at Sebele = ~16 min
    assert 12 <= live[0]["minutes_away"] <= 20


def test_no_live_eta_for_stop_behind_or_terminus(client):
    post(client, *BETWEEN_PHAKALANE_AND_SEBELE, speed_kmh=30)
    assert live_deps(client, "phakalane") == []  # already passed
    assert live_deps(client, "game-city") == []  # trip ends there: an arrival, not a departure


def test_live_bus_replaces_its_scheduled_run(client):
    post(client, *BETWEEN_PHAKALANE_AND_SEBELE, speed_kmh=30)
    deps = client.get("/stops/broadhurst/departures", params={"limit": 20}).json()["departures"]
    live = next(d for d in deps if d["source"] == "live")
    t_live = datetime.fromisoformat(live["time"])
    for d in deps:
        if d["source"] == "scheduled" and d["route_id"] == ROUTE and d["direction"] == "outbound":
            assert abs((datetime.fromisoformat(d["time"]) - t_live).total_seconds()) > 15 * 60


def test_direction_from_trip_id_and_from_movement(client):
    v = post(client, *NEAR_SEBELE, trip_id=f"{ROUTE}-in-0800").json()["vehicle"]
    assert v["direction"] == "inbound"

    t0 = datetime.now(UTC)
    post(client, *BETWEEN_PHAKALANE_AND_SEBELE, ts=t0, vehicle_id="bus-2", trip_id="driver-abc")
    v = post(client, *NEAR_SEBELE, ts=t0 + timedelta(seconds=60), vehicle_id="bus-2", trip_id="driver-abc")
    v = v.json()["vehicle"]
    assert v["direction"] == "outbound"
    assert 50 < v["speed_kmh"] < 120  # ~1.45 km in 60 s, derived from movement


def test_off_route_bus_gives_no_eta(client):
    v = post(client, -24.40, 25.70, speed_kmh=30).json()["vehicle"]
    assert v["off_route"]
    assert live_deps(client, "broadhurst") == []


def test_unknown_route_rejected(client):
    assert post(client, *NEAR_SEBELE, route_id="nope").status_code == 404


def test_end_trip_removes_vehicle(client):
    post(client, *NEAR_SEBELE)
    assert client.delete("/driver/vehicles/bus-1").status_code == 200
    assert client.get(f"/live/routes/{ROUTE}").json()["vehicles"] == []
    assert client.delete("/driver/vehicles/bus-1").status_code == 404


def test_websocket_snapshot_then_updates(client):
    post(client, *BETWEEN_PHAKALANE_AND_SEBELE, vehicle_id="bus-1")
    with client.websocket_connect(f"/live/routes/{ROUTE}") as ws:
        snap = ws.receive_json()
        assert snap["type"] == "snapshot" and [v["vehicle_id"] for v in snap["vehicles"]] == ["bus-1"]

        post(client, *NEAR_SEBELE, vehicle_id="bus-1")
        msg = ws.receive_json()
        assert msg["type"] == "vehicle" and msg["vehicle"]["vehicle_id"] == "bus-1"

        client.delete("/driver/vehicles/bus-1")
        assert ws.receive_json() == {"type": "removed", "vehicle_id": "bus-1", "reason": "unspecified"}


def test_timetable_only_when_at_is_given(client):
    post(client, *BETWEEN_PHAKALANE_AND_SEBELE, speed_kmh=30)
    deps = client.get("/stops/broadhurst/departures", params={"at": "2026-12-01T08:00:00"}).json()["departures"]
    assert deps and all(d["source"] == "scheduled" for d in deps)


def test_stale_vehicles_pruned():
    now = [0.0]
    store = LiveStore(stale_after_s=90, clock=lambda: now[0])
    shape = main.shapes[ROUTE]
    store.update(
        Position(vehicle_id="b", trip_id="t", route_id=ROUTE, lat=-24.58, lon=25.95, timestamp=datetime.now(UTC)),
        shape,
    )
    now[0] = 60
    assert store.count() == 1 and store.prune() == []
    now[0] = 91
    assert store.count() == 0
    assert [v.vehicle_id for v in store.prune()] == ["b"] and store.vehicles == {}



def test_assignment_from_nearest_terminus(client):
    stops = client.get(f"/routes/{ROUTE}").json()["stops"]
    first, last = stops[0], stops[-1]

    a = client.get("/driver/assignment", params={"vehicle_id": "phone-1", "lat": first["lat"], "lon": first["lon"]}).json()
    assert (a["route_id"], a["direction"]) == (ROUTE, "outbound")
    assert a["origin"]["id"] == first["stop_id"] and a["destination"]["id"] == last["stop_id"]
    assert a["trip_id"].startswith(f"{ROUTE}-out-") and a["distance_to_origin_m"] < 1

    b = client.get("/driver/assignment", params={"vehicle_id": "phone-1", "lat": last["lat"], "lon": last["lon"]}).json()
    assert (b["route_id"], b["direction"]) == (ROUTE, "inbound") and b["trip_id"].startswith(f"{ROUTE}-in-")


def test_assignment_without_location_is_stable(client):
    params = {"vehicle_id": "phone-xyz"}
    a, b = (client.get("/driver/assignment", params=params).json() for _ in range(2))
    assert a == b and a["distance_to_origin_m"] is None


def test_end_trip_reason_is_broadcast(client):
    post(client, *NEAR_SEBELE)
    with client.websocket_connect(f"/live/routes/{ROUTE}") as ws:
        ws.receive_json()  # snapshot
        r = client.delete("/driver/vehicles/bus-1", params={"reason": "breakdown"})
        assert r.json() == {"ok": True, "reason": "breakdown"}
        assert ws.receive_json() == {"type": "removed", "vehicle_id": "bus-1", "reason": "breakdown"}
    assert client.delete("/driver/vehicles/bus-1", params={"reason": "nonsense"}).status_code == 422
