"""Collector: runs on a schedule. Saves one snapshot (roads + traffic speed + wind
+ CAMS background + station PM2.5) to S3."""
import datetime as dt
import json
from concurrent.futures import ThreadPoolExecutor
import math
import os

import boto3
import mapbox_vector_tile
import requests

S3 = boto3.client("s3")
BUCKET = os.environ["BUCKET"]
TOMTOM_KEY = os.environ["TOMTOM_KEY"]
ST_LAT = float(os.environ.get("STATION_LAT", "0"))
ST_LON = float(os.environ.get("STATION_LON", "0"))
STATION_HALF_M = 300
ZOOM = 15


def tile_xy(lat, lon, z):
    n = 2 ** z
    return (int((lon + 180) / 360 * n),
            int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n))


def tiles_for_area(lat, lon, half_m, z):
    dlat, dlon = half_m / 111320, half_m / (111320 * math.cos(math.radians(lat)))
    x0, y0 = tile_xy(lat + dlat, lon - dlon, z)
    x1, y1 = tile_xy(lat - dlat, lon + dlon, z)
    return [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]


def px_to_lonlat(px, py, z, x, y, extent):
    n = 2 ** z
    return ((x + px / extent) / n * 360 - 180,
            math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + py / extent) / n)))))


def fetch_tile(z, x, y):
    r = requests.get(
        f"https://api.tomtom.com/maps/orbis/traffic/flow/vector/tile/{z}/{x}/{y}",
        params={"apiVersion": 2},
        headers={"TomTom-Api-Key": TOMTOM_KEY, "Accept": "application/vnd.mapbox-vector-tile"},
        timeout=30)
    if r.status_code in (401, 403):
        raise RuntimeError(f"TomTom rejected the key (HTTP {r.status_code})")
    if r.status_code == 429:
        raise RuntimeError("TomTom rate limit hit (HTTP 429)")
    r.raise_for_status()
    return r.content


def decode_tile(data):
    try:
        return mapbox_vector_tile.decode(data, default_options={"y_coord_down": True})
    except TypeError:
        return mapbox_vector_tile.decode(data, y_coord_down=True)


def segments_from_decoded(decoded, z, x, y):
    out = []
    for layer in decoded.values():
        ext = layer.get("extent", 4096)
        for f in layer["features"]:
            g, p = f["geometry"], f["properties"]
            lines = ([g["coordinates"]] if g["type"] == "LineString"
                     else g["coordinates"] if g["type"] == "MultiLineString" else [])
            for line in lines:
                pts = [px_to_lonlat(a, b, z, x, y, ext) for a, b in line]
                if len(pts) >= 2:
                    out.append({"category": p.get("road_category", "street"),
                                "rel_speed": round(float(p.get("relative_speed", 1.0)), 3),
                                "lonlat": [[round(a, 5), round(b, 5)] for a, b in pts]})
    return out


def get_segments(lat, lon, half_m):
    tiles = tiles_for_area(lat, lon, half_m + 150, ZOOM)
    with ThreadPoolExecutor(max_workers=8) as pool:          # tiles are independent: fetch together
        blobs = list(pool.map(lambda t: fetch_tile(ZOOM, t[0], t[1]), tiles))
    segs, seen = [], set()
    for (x, y), blob in zip(tiles, blobs):
        for s in segments_from_decoded(decode_tile(blob), ZOOM, x, y):
            a, b = s["lonlat"][0], s["lonlat"][-1]
            k = (s["category"], a[0], a[1], b[0], b[1])
            if k not in seen:
                seen.add(k)
                segs.append(s)
    return segs


def get_json(url, params):
    r = requests.get(url, params=params, timeout=30)
    r.raise_for_status()
    return r.json()


def get_weather(lat, lon):
    with ThreadPoolExecutor(max_workers=2) as pool:
        fw = pool.submit(get_json, "https://api.open-meteo.com/v1/forecast", {
            "latitude": lat, "longitude": lon, "current": "wind_speed_10m,wind_direction_10m",
            "wind_speed_unit": "ms", "timezone": "Asia/Kolkata"})
        fa = pool.submit(get_json, "https://air-quality-api.open-meteo.com/v1/air-quality", {
            "latitude": lat, "longitude": lon, "current": "pm2_5", "timezone": "Asia/Kolkata"})
        w, a = fw.result()["current"], fa.result()["current"]
    wind = {"u": float(w["wind_speed_10m"]), "dir_from": float(w["wind_direction_10m"])}
    return wind, float(a["pm2_5"])


def near(lat1, lon1, lat2, lon2, max_m):
    dy = (lat1 - lat2) * 110540
    dx = (lon1 - lon2) * 111320 * math.cos(math.radians(lat1))
    return math.hypot(dx, dy) <= max_m


def fresh(utc_str, max_hours=3):
    """True if an ISO timestamp is no older than max_hours."""
    try:
        t = dt.datetime.fromisoformat(utc_str.replace("Z", "+00:00"))
        return (dt.datetime.now(dt.timezone.utc) - t) <= dt.timedelta(hours=max_hours)
    except Exception:
        return False

def get_station():
    """Latest PM2.5 from one OpenAQ station. Returns None if not configured / fails."""
    key = os.environ.get("OPENAQ_KEY", "")
    loc = os.environ.get("OPENAQ_LOCATION_ID", "0")
    sensor = os.environ.get("OPENAQ_SENSOR_ID", "0")
    if not key or loc == "0" or sensor == "0":
        return None
    try:
        r = requests.get(f"https://api.openaq.org/v3/locations/{loc}/latest",
                         headers={"X-API-Key": key}, timeout=20)
        r.raise_for_status()
        for row in r.json().get("results", []):
            if str(row.get("sensorsId")) == str(sensor):
                if not fresh((row.get("datetime") or {}).get("utc")):
                    print("station reading is stale, ignoring it")
                    return None
                return {"pm25": float(row["value"]),
                        "datetime_utc": (row.get("datetime") or {}).get("utc"),
                        "location_id": loc}
    except Exception as e:
        print("station fetch failed:", e)
    return None


def lambda_handler(event, context):
    # A scheduled run has no lat/lon in the event; an on-demand call from the engine does.
    custom = "lat" in event and "lon" in event       # a search from the page, not the schedule
    lat = float(event.get("lat") or os.environ["CENTER_LAT"])
    lon = float(event.get("lon") or os.environ["CENTER_LON"])
    half_m = min(float(event.get("half_m") or os.environ.get("HALF_SIZE_M", 1000)), 1500)

    now = dt.datetime.now(dt.timezone.utc)
    ist = now + dt.timedelta(hours=5, minutes=30)
    key = f"snapshots/{now:%Y-%m-%d}/{now:%H%M%S}_{lat:.3f}_{lon:.3f}.json"

    wind, cams = get_weather(lat, lon)
    target = get_segments(lat, lon, half_m)
    if not target:
        raise RuntimeError("TomTom returned no road segments - check key and area")
    areas = {"target": {"lat": lat, "lon": lon, "half_m": half_m, "segments": target}}
    use_station = bool(ST_LAT and ST_LON) and near(lat, lon, ST_LAT, ST_LON, 3000)
    if use_station:
        areas["station"] = {"lat": ST_LAT, "lon": ST_LON, "half_m": STATION_HALF_M,
                            "segments": get_segments(ST_LAT, ST_LON, STATION_HALF_M)}

    snap = {"key": key, "time_utc": now.isoformat(timespec="seconds"),
             "time_ist": ist.strftime("%Y-%m-%d %H:%M"), "wind": wind, "cams_pm25": cams,
             "station": get_station() if use_station else None, "areas": areas}
    body = json.dumps(snap, separators=(",", ":"))
    S3.put_object(Bucket=BUCKET, Key=key, Body=body, ContentType="application/json")
    if not custom:      # latest.json always means "the default area", so a search never replaces it
        S3.put_object(Bucket=BUCKET, Key="latest.json", Body=body, ContentType="application/json")
    print(f"saved {key}: {len(target)} road pieces, wind {wind}, cams {cams}")
    return {"ok": True, "key": key, "road_pieces": len(target)}
