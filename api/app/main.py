from fastapi import FastAPI

from .live import Position, latest_positions

app = FastAPI(title="TANA Bus Concept API")


@app.get("/health")
def health():
    return {"ok": True, "live_vehicles": len(latest_positions)}


# Day 2: GET /routes, /routes/{id}, /stops/nearby, /stops/{id}/departures
# Day 3: WS /live/routes/{id}


@app.post("/driver/positions")
def post_position(pos: Position):
    """Shared by the simulator and the driver app, so fake and real buses are treated the same."""
    latest_positions[pos.vehicle_id] = pos
    return {"ok": True}
