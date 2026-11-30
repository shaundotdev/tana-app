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
python simulator/simulate.py      # API_URL env var overrides http://localhost:8000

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
