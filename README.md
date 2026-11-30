# TANA Bus (Concept)

A concept app for Gaborone's TANA buses that shows live bus positions and ETAs on the two pilot routes
(Phakalane–Game City, Tlokweng–Metsimotlhabe).

> **Unofficial concept.** Not affiliated with TANA or the Government of Botswana. Bus positions and the
> timetable are simulated.

## Structure

| Folder       | What it is                                                         |
| ------------ | ------------------------------------------------------------------ |
| `api/`       | FastAPI backend: routes/stops/timetable, live positions, WebSocket, ETAs |
| `api/seed/`  | `routes.geojson`, `stops.json`, `timetable.json` + seed script     |
| `simulator/` | `simulate.py`: moves 4 fake buses, POSTs to `/driver/positions` every 3 s |
| `app/`       | Expo (React Native + TypeScript, Expo Router) app with `(rider)` and `(driver)` modes |
| `docs/`      | Screenshots, demo video, architecture diagram                      |

## Run locally

```bash
# Backend (Python 3.12)
python -m venv .venv
.venv/Scripts/activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cd api && fastapi dev app/main.py  # http://localhost:8000/docs — creates and seeds the DB on first start
python -m seed.seed               # (from api/) wipe and re-seed after editing api/seed/*
pytest                            # (from api/) run the API tests

# Simulator (separate terminal)
python simulator/simulate.py      # env: API_URL (http://localhost:8000), SPEEDUP (1; try 5 for demos)
pytest simulator                  # simulator tests

# App (separate terminal)
cd app
cp .env.example .env              # set EXPO_PUBLIC_API_URL to your PC's LAN IP for a real phone
npm install
npx expo start
```

Without `DATABASE_URL` set, the API uses a local SQLite file (`api/tana.db`). Set it to a Postgres URL to use
Postgres instead.

> The route lines and stop positions in `api/seed/` are rough **placeholders** (marked `"placeholder": true`)
> until they're traced properly on geojson.io.

`react-native-maps`, `expo-location` and `expo-notifications` need a development build for full
functionality (`npx expo run:android`, or `npx eas-cli@latest build --profile development`).

## How the simulator works

The simulator posts to the **same endpoint as the driver app** (`POST /driver/positions`), so the backend
treats fake and real buses the same way.

1. It loads each route line and timetable from the API and puts 2 buses on each route, starting at opposite ends.
2. Every 3 s it moves each bus along the line at 30–40 km/h, with small random speed changes so ETAs look
   realistic. Buses slow to half speed in the last 150 m before a stop.
3. Buses wait 20–30 s at each stop and turn around at the end of the route.
4. Each run uses the ID of the nearest scheduled trip (e.g. `phakalane-gamecity-out-1700`), so the API
   shows the live bus in place of its timetable entry instead of listing both.

## Deploy (free)

The API runs on Render's free tier with the simulator embedded (`RUN_SIMULATOR=1`), so only one service
has to stay on. Postgres comes from Neon's free tier.

1. **Neon:** create a project at neon.tech and copy the connection string (`postgresql://...`).
2. **Render:** New → Blueprint → pick this repo. Render reads [`render.yaml`](render.yaml) and asks for
   `DATABASE_URL`. Paste the Neon string. The API creates and seeds its tables on first start.
3. **Keep it awake:** free Render services sleep after ~15 min without outside requests, which would stop
   the buses. A free uptime monitor (e.g. UptimeRobot) hitting `https://<your-app>.onrender.com/health`
   every 5 minutes keeps it running.

To run the simulator as its own process instead (any host with background workers), leave
`RUN_SIMULATOR` unset and run `python simulator/simulate.py` with `API_URL` pointing at the API.
