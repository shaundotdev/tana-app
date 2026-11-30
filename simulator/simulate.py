"""Day 4: move 4 fake buses (2 per route, opposite ends) and POST to /driver/positions every 3 s.

~30-40 km/h with small random variation, 20-30 s dwell at each stop, reverse at route end.
"""
import os

API_URL = os.environ.get("API_URL", "http://localhost:8000")
TICK_SECONDS = 3

if __name__ == "__main__":
    print(f"Simulator will post to {API_URL}/driver/positions every {TICK_SECONDS}s (not implemented yet)")
