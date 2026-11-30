"""Optionally run the simulator inside the API process (RUN_SIMULATOR=1).

Free hosts allow one always-on web service, not a separate worker. The embedded simulator still POSTs to
/driver/positions over HTTP, exactly like the driver app, so fake and real buses stay indistinguishable.
"""

import logging
import sys
import threading
from pathlib import Path

from .config import settings

log = logging.getLogger(__name__)
SIMULATOR_DIR = Path(__file__).resolve().parents[2] / "simulator"


def start_if_enabled() -> None:
    if not settings.run_simulator:
        return
    if str(SIMULATOR_DIR) not in sys.path:
        sys.path.insert(0, str(SIMULATOR_DIR))
    import simulate  # optional; lives outside the api package

    url = f"http://127.0.0.1:{settings.port}"
    # Daemon thread: dies with the server. It retries until the server is accepting connections.
    threading.Thread(target=simulate.run, kwargs={"api_url": url}, name="simulator", daemon=True).start()
    log.warning("Embedded simulator started, posting to %s", url)
