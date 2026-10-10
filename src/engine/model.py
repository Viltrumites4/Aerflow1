"""The line-source model: roads -> point sources -> traffic index -> PM2.5 -> US AQI."""
import math

import numpy as np

STEP_M, DECAY_L, ISO_FLOOR, U0, CONGESTION_A = 10.0, 120.0, 0.25, 1.0, 1.5
CLASS_W = {"trunk": 1.0, "trunk_link": 0.5, "primary": 0.7, "primary_link": 0.35,
           "secondary": 0.5, "secondary_link": 0.25, "tertiary": 0.3,
           "tertiary_link": 0.15, "street": 0.1, "service": 0.05}

# US AQI, PM2.5 (pm_lo, pm_hi, aqi_lo, aqi_hi, name) - older breakpoints, as aqi.in uses
AQI_BANDS = [
    (0.0, 12.0, 0, 50, "Good"),
    (12.1, 35.4, 51, 100, "Moderate"),
    (35.5, 55.4, 101, 150, "Unhealthy for Sensitive Groups"),
    (55.5, 150.4, 151, 200, "Unhealthy"),
    (150.5, 250.4, 201, 300, "Very Unhealthy"),
    (250.5, 500.4, 301, 500, "Hazardous"),
]


def pm25_to_aqi(pm):
    pm = math.floor(max(float(pm), 0.0) * 10) / 10
    for lo, hi, alo, ahi, name in AQI_BANDS:
        if pm <= hi:
            return alo + (ahi - alo) * (pm - lo) / (hi - lo), name
    return 500.0, AQI_BANDS[-1][4]


def to_local_m(lon, lat, c):
    """lon/lat -> metres east/north of centre c=(lat0, lon0)."""
    return ((np.asarray(lon) - c[1]) * 111320 * math.cos(math.radians(c[0])),
            (np.asarray(lat) - c[0]) * 110540)


def from_local_m(x, y, c):
    return c[0] + y / 110540, c[1] + x / (111320 * math.cos(math.radians(c[0])))


def emission_weight(cat, rel):
    return CLASS_W.get(cat, 0.1) * (1 + CONGESTION_A * (1 - min(max(rel, 0.0), 1.0)))


def seg_length(s, c):
    lon, lat = zip(*s["lonlat"])
    ex, ny = to_local_m(lon, lat, c)
    return float(np.hypot(np.diff(ex), np.diff(ny)).sum())


def build_sources(segs, c):
    """Point sources every STEP_M metres along each road piece.
    Returns (x, y, weight, segment_id) arrays."""
    sx, sy, sw, sid = [], [], [], []
    for i, s in enumerate(segs):
        lon, lat = zip(*s["lonlat"])
        ex, ny = to_local_m(lon, lat, c)
        w = emission_weight(s["category"], s["rel_speed"])
        for j in range(len(ex) - 1):
            L = math.hypot(ex[j + 1] - ex[j], ny[j + 1] - ny[j])
            n = max(1, int(L // STEP_M))
            for t in (np.arange(n) + 0.5) / n:
                sx.append(ex[j] + t * (ex[j + 1] - ex[j]))
                sy.append(ny[j] + t * (ny[j + 1] - ny[j]))
                sw.append(w * (L / n) / STEP_M)
                sid.append(i)
    return np.array(sx), np.array(sy), np.array(sw), np.array(sid)


def traffic_index(pts, src, u, dir_from, chunk=300):
    """Traffic index at each point (N,2 local metres). Chunked to save memory."""
    sx, sy, sw, _ = src
    wx, wy = -math.sin(math.radians(dir_from)), -math.cos(math.radians(dir_from))
    out = np.zeros(len(pts))
    for a in range(0, len(pts), chunk):
        p = pts[a:a + chunk]
        dx, dy = p[:, 0][:, None] - sx[None, :], p[:, 1][:, None] - sy[None, :]
        d = np.maximum(np.hypot(dx, dy), 10.0)
        down = ISO_FLOOR + (1 - ISO_FLOOR) * np.clip((dx * wx + dy * wy) / d, 0, None)
        out[a:a + chunk] = (sw[None, :] * np.exp(-d / DECAY_L) * down / (u + U0)).sum(axis=1)
    return out
