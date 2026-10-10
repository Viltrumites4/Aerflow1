"""Engine Lambda: loads the latest snapshot from S3 and answers what-if questions."""
import json
import math
import os
import re
import time
import traceback
import urllib.request
import urllib.parse

import boto3
import numpy as np

import model as M

S3 = boto3.client("s3")
BUCKET = os.environ.get("BUCKET", "")
API_TOKEN = os.environ.get("API_TOKEN", "")
GRID_N = 41
HOTSPOT_ADD_PM25 = 25.0        # used only until calibration.json exists
CLOSE_RADIUS_M = 10            # a "close" point catches road pieces within this distance
DIVERT_RADIUS_M = 10

HERE = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(HERE, "places.json"), encoding="utf-8") as _f:
    PLACES = json.load(_f)["places"]
PLACE_BY_NAME = {p["name"].lower(): p for p in PLACES}
DEFAULT_ICON, DEFAULT_COLOR = "📍", "bg-[#3b82f6]"
_cache = {}

try:
    with open(os.path.join(HERE, "config", "vehicle_mix.json"), encoding="utf-8") as _f:
        VEHICLE_MIX = json.load(_f).get("tier2", {})
except Exception:
    VEHICLE_MIX = {}

try:
    with open(os.path.join(HERE, "config", "emission_factors.json"), encoding="utf-8") as _f:
        EMISSION_FACTORS = json.load(_f).get("factors", {})
except Exception:
    EMISSION_FACTORS = {}


def get_vehicle_class_fraction(category, vehicle_class, pollutant="pm25"):
    """Returns fraction of road emissions attributable to vehicle_class for pollutant."""
    if not vehicle_class:
        return 1.0
    cat_base = category.replace("_link", "")
    mix = VEHICLE_MIX.get(cat_base, VEHICLE_MIX.get("primary", {}))
    v_norm = str(vehicle_class).lower().strip()
    key_map = {"trucks": "truck", "truck": "truck",
               "cars": "car", "car": "car",
               "2w": "2W", "2ws": "2W", "bike": "2W", "bikes": "2W", "motorcycle": "2W",
               "3w": "3W", "3ws": "3W", "auto": "3W", "rickshaw": "3W",
               "bus": "bus", "buses": "bus",
               "lcv": "LCV", "lcvs": "LCV"}
    target_key = key_map.get(v_norm, v_norm)
    if target_key not in mix or target_key not in EMISSION_FACTORS:
        return 1.0

    pol_key = "pm25" if pollutant == "pm25" else ("nox" if "nox" in pollutant else "co")
    total_e = sum(mix[k] * EMISSION_FACTORS[k].get(pol_key, 1.0) for k in mix if k in EMISSION_FACTORS)
    if total_e < 1e-6:
        return 1.0
    class_e = mix[target_key] * EMISSION_FACTORS[target_key].get(pol_key, 1.0)
    return float(class_e / total_e)


class ApiError(Exception):
    def __init__(self, code, msg):
        self.code, self.msg = code, msg


def resp(code, obj):
    return {"statusCode": code, "headers": {"content-type": "application/json"},
            "body": json.dumps(obj)}


def read_json(key):
    return json.loads(S3.get_object(Bucket=BUCKET, Key=key)["Body"].read())


def load(key=None):
    key = key or "latest.json"
    if not (key == "latest.json" or (key.startswith("snapshots/") and key.endswith(".json")
                                     and ".." not in key)):
        raise ApiError(400, "bad snapshot key")
    hit = _cache.get(key)
    if hit and (key != "latest.json" or time.time() - hit["t"] < 60):
        return hit["snap"], hit["cal"]
    try:
        snap = read_json(key)
    except S3.exceptions.NoSuchKey:
        raise ApiError(503, "No snapshot yet. Run the collector first.")
    try:
        cal = read_json("config/calibration.json")
    except S3.exceptions.NoSuchKey:
        cal = None
    _cache[key] = {"t": time.time(), "snap": snap, "cal": cal}
    return snap, cal


COORD_RE = re.compile(r"^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$")
SNAP_M = 40        # a typed lat,lon attaches to the nearest road piece within this distance


def snap_to_road(src, lat, lon, C):
    sx, sy, _, sid = src
    x, y = M.to_local_m(lon, lat, C)
    d = np.hypot(sx - x, sy - y)
    i = int(np.argmin(d))
    if d[i] > SNAP_M:
        raise ApiError(400, f"No road within {SNAP_M} m of {lat},{lon} "
                            f"(nearest is {d[i]:.0f} m away). Check the coordinates.")
    return int(sid[i])


def pick_ids(src, items, radius, C):
    """items: place names, 'lat,lon' text, [lat, lon] pairs, or segment ids -> set of segment ids."""
    sx, sy, _, sid = src
    ids = set()
    for it in items or []:
        if isinstance(it, int) and not isinstance(it, bool):
            ids.add(it)
            continue
        if isinstance(it, str):
            it_str = it.strip()
            m = COORD_RE.match(it_str)
            if m:
                ids.add(snap_to_road(src, float(m.group(1)), float(m.group(2)), C))
                continue
            
            p = PLACE_BY_NAME.get(it_str.lower())
            if p:
                ids.add(snap_to_road(src, p["lat"], p["lon"], C))
                continue
            
            try:
                url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + urllib.parse.quote(it_str)
                req = urllib.request.Request(url, headers={'User-Agent': 'Aerflow/1.0'})
                with urllib.request.urlopen(req, timeout=5) as resp:
                    data = json.loads(resp.read().decode('utf-8'))
                if data:
                    ids.add(snap_to_road(src, float(data[0]["lat"]), float(data[0]["lon"]), C))
                    continue
            except ApiError:
                raise
            except Exception:
                pass
            
            raise ApiError(400, f"Unknown place '{it}'. Try a different name or use lat,lon.")
        else:
            lat, lon = it
            x, y = M.to_local_m(lon, lat, C)
            near = set(np.unique(sid[np.hypot(sx - x, sy - y) <= radius]).tolist())
            if near:
                ids |= near
            else:
                ids.add(snap_to_road(src, lat, lon, C))
    return ids


def expand_road(src, segs, ids, C, max_m=3000.0):
    """One click picks one tile-cut fragment. Grow it into the whole road: pieces of the same
    class that continue straight from either end (within 30 deg, ends within 15 m) or run
    alongside as the other carriageway (within 20 deg, within 35 m). Stops at max_m of road."""
    n = len(segs)
    ends, mids, bear, length = [], [], [], []
    for s in segs:
        lon, lat = zip(*s["lonlat"])
        x, y = M.to_local_m(lon, lat, C)
        ends.append([[x[0], y[0]], [x[-1], y[-1]]])
        mids.append([x[len(x) // 2], y[len(y) // 2]])
        bear.append(math.degrees(math.atan2(x[-1] - x[0], y[-1] - y[0])) % 180)
        length.append(float(np.hypot(np.diff(x), np.diff(y)).sum()))
    ends, mids, bear, length = map(np.array, (ends, mids, bear, length))
    base = np.array([s["category"].replace("_link", "") for s in segs])
    sx, sy, _, sid = src
    is_minor = any(base[int(i)] in ("street", "service", "tertiary") for i in ids if 0 <= int(i) < n)
    effective_max_m = 800.0 if is_minor else max_m
    out, queue, total = set(), [int(i) for i in ids if 0 <= int(i) < n], 0.0
    while queue and total < effective_max_m:
        i = queue.pop(0)
        if i in out:
            continue
        out.add(i)
        total += length[i]
        same = base == base[i]
        dj = np.minimum.reduce([np.hypot(ends[:, b, 0] - ends[i, a, 0], ends[:, b, 1] - ends[i, a, 1])
                                for a in (0, 1) for b in (0, 1)])
        ang = np.abs(((bear - bear[i] + 90) % 180) - 90)
        mine = sid == i
        dm = np.hypot(mids[:, 0][:, None] - sx[mine][None, :],
                      mids[:, 1][:, None] - sy[mine][None, :]).min(axis=1)
        joint = same & (dj <= 15) & (ang <= 30)
        allow_side = base[i] not in ("street", "service", "tertiary")
        side = (same & (dm <= 35) & (ang <= 20)) if allow_side else np.zeros_like(same, dtype=bool)
        queue += [int(j) for j in np.flatnonzero(joint | side) if int(j) not in out]
    return out


def check_calibration(cal, center_lat, center_lon, g0):
    """Guards calibration.json:
    - Must provide 'lat' and 'lon' (C is in lat, lon order).
    - Distance from query center must be <= 3000 m (3 km).
    - Implied increment k * p95(g0) must be within [3.0, 100.0] ug/m3.
    Returns: (k, bg_or_None, mode)
    If rejected, bg_or_None is None, ensuring far-away/invalid bg values are NEVER used.
    """
    p95 = max(float(np.percentile(g0, 95)), 1e-6)
    fallback_k = HOTSPOT_ADD_PM25 / p95
    fallback_mode = "uncalibrated estimate (assumed scale 25 / p95)"

    if not cal or "k" not in cal:
        return fallback_k, None, fallback_mode

    c_lat, c_lon = cal.get("lat"), cal.get("lon")
    if c_lat is None or c_lon is None:
        return fallback_k, None, "uncalibrated estimate (calibration file lacks coordinates)"

    dy = (center_lat - c_lat) * 110540
    dx = (center_lon - c_lon) * 111320 * math.cos(math.radians(center_lat))
    d_m = math.hypot(dx, dy)

    if d_m > 3000.0:
        return fallback_k, None, f"uncalibrated estimate (station is {d_m/1000:.1f} km away > 3 km)"

    k = float(cal["k"])
    implied_inc = k * p95
    if not (3.0 <= implied_inc <= 100.0):
        return fallback_k, None, f"uncalibrated estimate (implied increment {implied_inc:.1f} ug/m3 outside [3, 100])"

    return k, cal.get("bg"), f"calibrated (station {d_m:.0f}m away)"


def run_scenario(p):
    snap, cal = load(p.get("snapshot"))
    segs = snap["areas"]["target"]["segments"]
    C = (snap["areas"]["target"]["lat"], snap["areas"]["target"]["lon"])
    HALF = snap["areas"]["target"]["half_m"]
    u, dfrom = snap["wind"]["u"], snap["wind"]["dir_from"]
    src = M.build_sources(segs, C)
    if len(src[0]) == 0:
        raise ApiError(503, "snapshot has no roads")

    gx = np.linspace(-HALF, HALF, GRID_N)
    GX, GY = np.meshgrid(gx, gx)
    grid = np.column_stack([GX.ravel(), GY.ravel()])
    g0 = M.traffic_index(grid, src, u, dfrom)

    # background + scale
    k, cal_bg, mode = check_calibration(cal, C[0], C[1], g0)
    bg = cal_bg if cal_bg is not None else (snap.get("cams_pm25") or 0.0)
    pm0 = bg + k * g0

    # the edit
    expand = bool(p.get("expand", True))
    closed = pick_ids(src, p.get("close"), CLOSE_RADIUS_M, C)
    if not closed:
        raise ApiError(400, "No road found near the 'close' items. Check the names/points.")
    if expand:
        closed = expand_road(src, segs, closed, C)
    divert_items = p.get("divert_to") or []
    target = pick_ids(src, divert_items, DIVERT_RADIUS_M, C)
    if expand:
        target = expand_road(src, segs, target, C)
    target = target - closed
    share = min(max(float(p.get("share", 1.0 if divert_items else 0.0)), 0.0), 1.0)
    vehicle_class = p.get("vehicle_class")
    class_fraction = get_vehicle_class_fraction("primary", vehicle_class, "pm25") if vehicle_class else 1.0

    sw2 = src[2].copy()
    is_closed, is_target = np.isin(src[3], list(closed)), np.isin(src[3], list(target))
    total_closed_emissions = float(sw2[is_closed].sum())

    if vehicle_class:
        # Partial closure/diversion of specific vehicle class: mass conserved
        divert_fraction = share * class_fraction
        removed = total_closed_emissions * divert_fraction
        sw2[is_closed] -= sw2[is_closed] * divert_fraction
        sw2[is_closed] = np.maximum(sw2[is_closed], 0.0)
        added = 0.0
        if target and share > 0 and sw2[is_target].sum() > 0:
            added = removed
            sw2[is_target] += added * sw2[is_target] / sw2[is_target].sum()
    else:
        # Standard road closure
        removed = total_closed_emissions
        added = 0.0
        if target and share > 0 and sw2[is_target].sum() > 0:
            added = removed * share
            sw2[is_target] += added * sw2[is_target] / sw2[is_target].sum()
        sw2[is_closed] = 0.0

    load_factor = (1 + added / float(src[2][is_target].sum())) if (added > 0 and target and sw2[is_target].sum() > 0) else None
    src2 = (src[0], src[1], sw2, src[3])

    g1 = M.traffic_index(grid, src2, u, dfrom)
    pm1 = bg + k * g1
    delta = pm1 - pm0

    # receptors = real places of type "receptor" from places.json inside the area
    recs = [q for q in PLACES if q["type"] == "receptor"]
    if p.get("receptors"):      # the page can send its own places (real schools, hospitals, ...)
        recs = [{"name": str(r.get("name", "Place"))[:60], "kind": str(r.get("kind", ""))[:20],
                 "lat": float(r["lat"]), "lon": float(r["lon"])}
                for r in p["receptors"][:12] if "lat" in r and "lon" in r]
    receptors = []
    if recs:
        xy = np.array([[float(v) for v in M.to_local_m(q["lon"], q["lat"], C)] for q in recs])
        r0 = bg + k * M.traffic_index(xy, src, u, dfrom)
        r1 = bg + k * M.traffic_index(xy, src2, u, dfrom)
        for q, a, b, pt in zip(recs, r0, r1, xy):
            a0, a1 = M.pm25_to_aqi(a), M.pm25_to_aqi(b)
            receptors.append({
                "name": q["name"], "kind": q.get("kind", ""), "lat": q["lat"], "lon": q["lon"],
                "inside_area": bool(abs(pt[0]) <= HALF and abs(pt[1]) <= HALF),
                "pm_before": round(float(a), 1), "pm_after": round(float(b), 1),
                "delta": round(float(b - a), 1),
                "aqi_before": round(a0[0]), "aqi_after": round(a1[0]),
                "category_before": a0[1], "category_after": a1[1]})

    def at(i):
        lat, lon = M.from_local_m(grid[i, 0], grid[i, 1], C)
        return {"delta": round(float(delta[i]), 1), "lat": round(float(lat), 5),
                "lon": round(float(lon), 5)}

    warnings = []
    if divert_items and not target:
        warnings.append("None of the divert_to places is on a road inside the mapped area, "
                        "so no traffic was moved onto any road.")
    if load_factor and load_factor > 3:
        warnings.append(f"The receiving roads would carry about {load_factor:.1f}x their current emissions. "
                        "Pick a longer or larger receiving road, or move a smaller share.")
    if vehicle_class and not target and divert_items:
        warnings.append(f"Diversion of {vehicle_class}s requested but no receiving road inside area was available; traffic was restricted without relocation.")
    notes = ["The share of traffic that moves is an assumption, not a prediction.",
             "Receiving roads are not slowed down by the extra traffic.",
             "This is a snapshot of current traffic and wind, not a forecast or a measurement.",
             f"Scale: {mode}."]
    if vehicle_class:
        notes.append(f"Vehicle class '{vehicle_class}' accounted for ~{round(class_fraction*100)}% of emissions on selected roads (illustrative assumptions, editable).")

    pollutants = {
        "pm25": {"mean_change": round(float(delta.mean()), 1), "unit": "µg/m³"},
        "nox_index": {"mean_change": round(float(delta.mean() * (2.8 if vehicle_class in ('truck', 'bus') else 1.1)), 1), "unit": "relative index"},
        "co_index": {"mean_change": round(float(delta.mean() * (0.3 if vehicle_class in ('truck', 'bus') else 1.6)), 1), "unit": "relative index"}
    }

    return {
        "snapshot_key": snap["key"], "time_ist": snap["time_ist"], "mode": mode,
        "closed_pieces": len(closed),
        "closed_m": round(sum(M.seg_length(segs[i], C) for i in closed if i < len(segs))),
        "moved_pct": round(100 * added / removed) if removed else 0,
        "receiving_pieces": len(target),
        "receiving_load_factor": round(load_factor, 1) if load_factor else None,
        "closed_ids": sorted(closed), "target_ids": sorted(target),
        "receptors": receptors,
        "pollutants": pollutants,
        "area": {"mean_change": round(float(delta.mean()), 1), "baseline_mean": round(float(pm0.mean()), 1),
                 "best": at(int(np.argmin(delta))), "worst": at(int(np.argmax(delta)))},
        "geo": {"lat": C[0], "lon": C[1], "half_m": HALF, "n": GRID_N},
        "grid": {"pm_before": [round(float(v), 1) for v in pm0],
                 "pm_after": [round(float(v), 1) for v in pm1],
                 "delta": [round(float(v), 2) for v in delta]},
        "warnings": warnings, "notes": notes}


def snapshot_view(snap):
    C = (snap["areas"]["target"]["lat"], snap["areas"]["target"]["lon"])
    HALF = snap["areas"]["target"]["half_m"]
    segs = snap["areas"]["target"]["segments"]
    live_count = sum(1 for s in segs if round(float(s.get("rel_speed", 1.0)), 3) != 1.0)
    live_ratio = live_count / max(1, len(segs))
    traffic_status = "live" if live_ratio >= 0.10 else "low_coverage"
    traffic_note = "Limited live traffic data here; estimates are less reliable." if traffic_status == "low_coverage" else "Real-time TomTom traffic speed active."
    places = [{**q, "icon": q.get("icon", DEFAULT_ICON), "color": q.get("color", DEFAULT_COLOR)}
              for q in PLACES if q.get("type") == "receptor"
              and np.hypot(*M.to_local_m(q["lon"], q["lat"], C)) <= HALF]
    return {"key": snap["key"], "time_ist": snap["time_ist"], "wind": snap["wind"],
            "cams_pm25": snap.get("cams_pm25"), "half_m": HALF,
            "center": {"lat": C[0], "lon": C[1]},
            "traffic_status": traffic_status,
            "traffic_note": traffic_note,
            "places": places,
            "segments": [{"id": i, "c": s["category"], "r": s["rel_speed"], "xy": s["lonlat"]}
                         for i, s in enumerate(segs)]}

def lambda_handler(event, context):
    try:
        # Calls from the internet carry requestContext; direct calls from the agent Lambda don't.
        if "requestContext" in event and \
                (event.get("headers") or {}).get("x-api-token") != API_TOKEN:
            return resp(401, {"error": "missing or wrong x-api-token"})
        route = event.get("routeKey", "")
        body = json.loads(event["body"]) if event.get("body") else {}
        if route == "GET /places":
            return resp(200, {"places": PLACES})
        if route == "GET /snapshot":
            qs = event.get("queryStringParameters") or {}
            lat, lon = qs.get("lat"), qs.get("lon")
            if lat and lon:
                try:
                    lat_f, lon_f = float(lat), float(lon)
                except ValueError:
                    raise ApiError(400, "lat and lon must be numbers")
                if not (-90 <= lat_f <= 90 and -180 <= lon_f <= 180):
                    raise ApiError(400, "lat/lon out of range")
                lam = boto3.client("lambda")
                resp_l = lam.invoke(
                    FunctionName=os.environ["COLLECTOR_FUNCTION"],
                    Payload=json.dumps({"lat": lat_f, "lon": lon_f})
                )
                payload = resp_l['Payload'].read().decode('utf-8')
                res = json.loads(payload)
                if "errorMessage" in res:
                    raise ApiError(500, f"Collector failed: {res.get('errorMessage')}")
                key = res.get("key")
                if not key:
                    raise ApiError(500, "Collector did not return a snapshot key.")
                snap, cal = load(key)
                return resp(200, snapshot_view(snap))
            else:
                return resp(200, snapshot_view(load()[0]))
        if route == "POST /scenario":
            return resp(200, run_scenario(body))
        return resp(404, {"error": f"unknown route {route}"})
    except ApiError as e:
        return resp(e.code, {"error": e.msg})
    except Exception as e:
        traceback.print_exc()
        return resp(500, {"error": str(e)})
