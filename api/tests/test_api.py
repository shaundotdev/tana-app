def test_routes_list(client):
    routes = client.get("/routes").json()
    assert {r["id"] for r in routes} == {"phakalane-gamecity", "tlokweng-metsimotlhabe"}
    assert all(r["length_m"] > 5_000 for r in routes)


def test_route_detail_stops_are_ordered_along_line(client):
    r = client.get("/routes/phakalane-gamecity").json()
    assert r["geometry"]["type"] == "LineString"
    assert r["stops"][0]["stop_id"] == "phakalane" and r["stops"][-1]["stop_id"] == "game-city"
    dists = [s["dist_m"] for s in r["stops"]]
    offsets = [s["offset_min"] for s in r["stops"]]
    assert dists == sorted(dists) and offsets == sorted(offsets)
    assert r["timetable"]["headway_min"] == 30


def test_unknown_route_404(client):
    assert client.get("/routes/nope").status_code == 404


def test_nearby_stops_sorted_and_includes_shared_stop(client):
    # Standing right at Main Mall, which both routes serve.
    stops = client.get("/stops/nearby", params={"lat": -24.655, "lon": 25.909}).json()
    assert stops[0]["id"] == "main-mall"
    assert stops[0]["route_ids"] == ["phakalane-gamecity", "tlokweng-metsimotlhabe"]
    assert [s["distance_m"] for s in stops] == sorted(s["distance_m"] for s in stops)


def test_departures_both_routes_and_directions(client):
    body = client.get("/stops/main-mall/departures", params={"at": "2026-12-01T08:00:00", "limit": 8}).json()
    deps = body["departures"]
    assert len(deps) == 8
    assert {d["route_id"] for d in deps} == {"phakalane-gamecity", "tlokweng-metsimotlhabe"}
    assert {d["direction"] for d in deps} == {"outbound", "inbound"}
    times = [d["scheduled_time"] for d in deps]
    assert times == sorted(times)
    assert all(0 <= d["minutes_away"] <= 30 for d in deps[:4])
    assert all(d["source"] == "scheduled" for d in deps)
    assert "Sample timetable" in body["note"]


def test_terminal_has_only_departures_away_from_it(client):
    deps = client.get("/stops/game-city/departures", params={"at": "2026-12-01T08:00:00"}).json()["departures"]
    assert deps and all(d["direction"] == "inbound" and d["headsign"] == "Phakalane" for d in deps)


def test_late_evening_rolls_over_to_next_morning(client):
    deps = client.get("/stops/phakalane/departures", params={"at": "2026-12-01T22:00:00"}).json()["departures"]
    assert deps[0]["scheduled_time"].startswith("2026-12-02T06:00")
