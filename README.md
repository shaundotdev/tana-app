# TANA Bus (Concept)

[![CI](https://github.com/shaundotdev/tana-app/actions/workflows/ci.yml/badge.svg)](https://github.com/shaundotdev/tana-app/actions/workflows/ci.yml)

<p align="center"><img src="app/assets/images/icon.png" width="96" alt="TANA Bus concept icon"></p>

A concept app for Gaborone's electric TANA buses. Riders see live bus positions and arrival times on the two
pilot routes (Phakalane–Game City, Tlokweng–Metsimotlhabe). Drivers share their bus's location from their
phone.

> **Unofficial concept.** Not affiliated with TANA or the Government of Botswana. Bus positions and the
> timetable are simulated.

| Buses near you | Live map | Route | Driver |
| -------------- | -------- | ----- | ------ |
| <img src="docs/screenshots/home.jpg" width="200" alt="Home: nearby stop with live and scheduled arrival times"> | <img src="docs/screenshots/map.jpg" width="200" alt="Live map with four buses on two routes"> | <img src="docs/screenshots/route.jpg" width="200" alt="Route screen: stops in order with the next arrival at each"> | <img src="docs/screenshots/driver.jpg" width="200" alt="Driver mode during a live trip"> |

**Demo video:** [docs/demo.mp4](docs/demo.mp4) (how it was recorded: [docs/demo-script.md](docs/demo-script.md))

## What it does

**Riders**
- **Buses near you:** the closest stops, from GPS, with a countdown to each bus ("in 5 min", "at 18:40").
  A live icon marks times worked out from a bus's real position. The rest come from the timetable.
- **Live map:** buses move smoothly along the route lines, updated over a WebSocket.
- **Route and stop screens:** every stop in order with the next arrival, and every bus due at a stop.
- **Notify me:** tap the bell on a bus to get a phone notification when it's 2, 5 or 10 minutes from your
  stop. The alert follows the live bus if it runs late or early.
- **Works offline:** route data is saved on the phone, so with no signal the app falls back to timetable
  times worked out on the phone. They match the server's times exactly.

**Drivers**
- The system assigns the next trip (route, direction, departure time) from the bus's position, so the
  driver only taps **Start trip**.
- While driving, the phone shares its position every 5 s, and the screen shows progress, the next stop
  and speed on a live map.
- The trip ends by itself at the last stop. Ending early takes a reason (breakdown, emergency,
  diversion…) and a 3-second hold. The server logs the reason.

## How it works

```mermaid
flowchart LR
  subgraph Phone["Expo app (iOS / Android)"]
    R[Rider screens]
    D[Driver mode]
  end
  subgraph Render["Render (free)"]
    API[FastAPI]
    SIM[Simulator<br/>4 buses]
  end
  DB[(Neon Postgres)]
  D -- "POST /driver/positions every 5 s" --> API
  SIM -- "same endpoint, every 3 s" --> API
  API -- "WebSocket: vehicle moves" --> R
  R -- "REST: stops, departures, routes" --> API
  API --- DB
```

- **ETAs:** distance along the route line to the stop, divided by the bus's recent speed (clamped to
  12–60 km/h), plus 30 s for each stop in between. With no live bus, the timetable time is shown instead.
- **Live layer:** the latest position of each bus is held in memory and broadcast to everyone watching
  that route. Buses that stop reporting for 90 s are dropped.
- **Stack:** Expo SDK 58 (React Native, TypeScript, Expo Router, react-native-maps, expo-notifications),
  FastAPI + SQLAlchemy + Shapely, Postgres (SQLite locally), pytest and ruff.

| Endpoint | What it returns |
| -------- | --------------- |
| `GET /routes`, `GET /routes/{id}` | Routes with their line, stops and timetable |
| `GET /stops/nearby?lat&lon` | The closest stops |
| `GET /stops/{id}/departures` | Next buses at a stop, live where possible |
| `WS /live/routes/{id}` | A snapshot of the buses, then each move as it happens |
| `GET /driver/assignment` | The next trip for a driver's bus |
| `POST /driver/positions`, `DELETE /driver/vehicles/{id}?reason=` | Driver location reports and trip endings |

## Try it

- **Android:** download the APK from the [latest release](https://github.com/shaundotdev/tana-app/releases/latest) and open it on the phone (allow installs from your browser when asked).
- **iPhone:** iOS installs outside the App Store need a paid Apple Developer account, so the iPhone version
  runs in **Expo Go** instead: `cd app && npx expo start`, then scan the QR code.

## Structure

| Folder       | What it is                                                         |
| ------------ | ------------------------------------------------------------------ |
| `api/`       | FastAPI backend: routes/stops/timetable, live positions, WebSocket, ETAs |
| `api/seed/`  | `routes.geojson`, `stops.json`, `timetable.json` + seed script     |
| `simulator/` | `simulate.py`: moves 4 fake buses, POSTs to `/driver/positions` every 3 s |
| `app/`       | Expo (React Native + TypeScript, Expo Router) app with `(rider)` and `(driver)` modes |
| `docs/`      | Icon source, screenshots, demo video and script                    |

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

Everything works in Expo Go, including maps, location and local notifications. Expo Go prints a warning
about *remote* push notifications, which this app doesn't use.

## Build an installable app (EAS, free tier)

```bash
cd app
npx eas-cli@latest login          # free Expo account
npx eas-cli@latest init           # links the project (adds extra.eas.projectId to app.json)
npx eas-cli@latest env:create --name GOOGLE_MAPS_ANDROID_KEY --value <key> --environment preview --visibility sensitive
npx eas-cli@latest build -p android --profile preview   # builds an APK in the cloud, ~20 min
```

The `preview` profile in [`app/eas.json`](app/eas.json) builds an Android APK that points at the hosted API.
When the build finishes, EAS gives you a link and QR code to install it. The free tier has a monthly build
allowance.

- **Maps key:** Android draws maps with Google Maps, so the APK needs a *Maps SDK for Android* key from Google
  Cloud. Restrict it to the package `com.shaundotdev.tanabus` and the SHA-1 shown under expo.dev → Credentials.
  [`app/app.config.js`](app/app.config.js) reads it from the EAS variable above, so it never goes in git.
  Expo Go and iOS (Apple Maps) need no key.
- **Code shrinking is off:** R8 broke the WorkManager database that `expo-notifications` uses, and the app crashed
  on launch, so `expo-build-properties` turns it off in [`app/app.json`](app/app.json).

The icon and splash images come from [`docs/brand/glyph.svg`](docs/brand/glyph.svg). To change them, edit
the SVG and run `node docs/brand/make-icons.mjs docs/brand/glyph.svg app/assets/images`, which needs
`puppeteer-core` and Microsoft Edge.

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
