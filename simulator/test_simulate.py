import random
from datetime import datetime

from shapely.geometry import LineString

from simulate import TZ, RouteInfo, SimBus, make_buses

# A straight 3 km route with stops at 0, 1000, 2000, 3000 m.
ROUTE = RouteInfo(
    "r",
    LineString([(0, 0), (3000, 0)]),
    [0.0, 1000.0, 2000.0, 3000.0],
    30,
    "06:00",
    "19:00",
)
NOON = datetime(2026, 12, 1, 12, 7, tzinfo=TZ)


def run_until(bus, cond, max_steps=10_000, dt=3.0, seed=1):
    rng = random.Random(seed)
    for i in range(max_steps):
        bus.step(dt, rng, NOON)
        if cond(bus):
            return i + 1
    raise AssertionError("condition never met")


def test_trip_id_picks_nearest_slot_and_clamps_to_service_hours():
    assert ROUTE.trip_id("outbound", NOON) == "r-out-1200"
    assert ROUTE.trip_id("inbound", datetime(2026, 12, 1, 12, 20, tzinfo=TZ)) == "r-in-1230"
    assert ROUTE.trip_id("outbound", datetime(2026, 12, 1, 3, 0, tzinfo=TZ)) == "r-out-0600"
    assert ROUTE.trip_id("outbound", datetime(2026, 12, 1, 23, 0, tzinfo=TZ)) == "r-out-1900"


def test_buses_start_at_opposite_ends():
    a, b = make_buses([ROUTE], NOON)
    assert (a.direction, a.dist) == ("outbound", 0.0)
    assert (b.direction, b.dist) == ("inbound", 3000.0)
    assert a.trip_id == "r-out-1200" and b.trip_id == "r-in-1200"


def test_bus_stops_and_dwells_at_each_stop():
    bus = SimBus("b", ROUTE, "outbound", 0.0, "t")
    run_until(bus, lambda b: b.dwell_left > 0)
    assert bus.dist == 1000.0 and 20 <= bus.dwell_left <= 30
    assert bus.position(NOON)["speed_kmh"] == 0.0
    # ~1 km at 30-40 km/h with a slow approach: roughly 100-130 s
    steps = run_until(SimBus("b", ROUTE, "outbound", 0.0, "t"), lambda b: b.dwell_left > 0)
    assert 90 <= steps * 3 <= 150


def test_speed_stays_in_range():
    bus = SimBus("b", ROUTE, "outbound", 0.0, "t")
    rng = random.Random(7)
    for _ in range(500):
        bus.step(3.0, rng, NOON)
        assert 30.0 <= bus.speed_kmh <= 40.0


def test_bus_reverses_at_terminus_with_new_trip():
    bus = SimBus("b", ROUTE, "outbound", 2500.0, "r-out-1130")
    run_until(bus, lambda b: b.direction == "inbound")
    assert bus.dist == 3000.0 and bus.trip_id == "r-in-1200"
    run_until(bus, lambda b: b.dist < 3000.0)  # and heads back
    assert bus.dist > 2000.0


def test_position_payload_matches_api_schema():
    p = SimBus("b", ROUTE, "outbound", 1500.0, "t").position(NOON)
    assert set(p) == {
        "vehicle_id",
        "trip_id",
        "route_id",
        "direction",
        "lat",
        "lon",
        "speed_kmh",
        "timestamp",
    }
