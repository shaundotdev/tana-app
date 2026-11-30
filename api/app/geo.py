"""Small geo helpers. A local equirectangular projection is accurate to well under 1% across
Greater Gaborone, which is plenty for ETAs and avoids needing PostGIS/pyproj in the prototype."""

import math

from shapely.geometry import LineString, Point

_LAT0 = -24.65  # Gaborone
_M_PER_DEG_LAT = 110_574.0
_M_PER_DEG_LON = 111_320.0 * math.cos(math.radians(_LAT0))


def to_xy(lon: float, lat: float) -> tuple[float, float]:
    """lon/lat degrees -> local metres."""
    return lon * _M_PER_DEG_LON, lat * _M_PER_DEG_LAT


def line_in_metres(coords: list[list[float]]) -> LineString:
    """GeoJSON [lon, lat] coordinates -> Shapely line in local metres."""
    return LineString([to_xy(lon, lat) for lon, lat in coords])


def distance_along(line_m: LineString, lon: float, lat: float) -> float:
    """Metres from the start of the line to the point's projection onto it."""
    return line_m.project(Point(to_xy(lon, lat)))


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6_371_000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))
