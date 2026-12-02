# Demo video script (about 90 seconds)

Record on an iPhone with **Control Centre → Screen Recording** (turn the microphone on if you narrate).
Save the result as `docs/demo.mp4`. Keep it under about 50 MB so GitHub shows it inline (`ffmpeg -i in.mov -vcodec h264 -crf 28 docs/demo.mp4`).

**Before recording**
- Open `https://tana-api.onrender.com/health` in the browser first, so the free server is awake and the buses are moving.
- Turn on Do Not Disturb (it still lets the app's own alert through if you allow it), set full brightness, and close other apps.
- Test the driver part once beforehand, so the location prompt doesn't appear mid-video.

| # | Time | Show | Say (optional) |
|---|------|------|----------------|
| 1 | 0:00 | Open the app from the home screen: icon, then splash fade. | "A concept app for Gaborone's electric TANA buses." |
| 2 | 0:05 | Home: scroll slowly over "Buses near you". Point at a live icon and an "in 5 min" time. | "It finds the stops closest to you and counts down to each bus. Green means a live estimate from the bus's real position." |
| 3 | 0:20 | Tap a bell → pick 2 min → Set alert. Show the "Your alerts" card. | "Tap the bell and it notifies you when the bus is close." |
| 4 | 0:30 | Tap **Live map**. Let the buses glide for 3–4 seconds. Tap a route. | "Buses move live on the map." |
| 5 | 0:40 | Route screen: switch direction, scroll the stop timeline. Tap a stop. | "Each route shows every stop with the next arrival." |
| 6 | 0:50 | Stop screen: the list of buses arriving here. | |
| 7 | 0:55 | Back to home → switch to **Driver**. Show the assigned trip, tap **Start trip**. | "Drivers get their next trip assigned automatically. They just tap Start." |
| 8 | 1:05 | Active trip: progress, next stop, map. Open "Can't finish this trip?" to show the reasons and the hold button. Don't hold it. | "The trip ends at the last stop. Ending early needs a reason." |
| 9 | 1:15 | Switch back to Rider. Turn on Airplane mode, pull to refresh: offline notice and timetable times. | "With no signal it falls back to the timetable stored on the phone." |
| 10 | 1:25 | The alert banner arrives (or cut to it if it came earlier). End on the home screen. | "Built with Expo, FastAPI and Postgres. Buses are simulated." |

**Screenshots for the README** (save in `docs/screenshots/`): `home.jpg`, `map.jpg`, `route.jpg` and `driver.jpg` (an active trip).
Take them with side button + volume up.
