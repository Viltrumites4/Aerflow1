"""Polyline-based road name matcher from OpenStreetMap via Overpass."""
import math
import urllib.parse
import urllib.request

_OVERPASS_CACHE = {}


def dist_point_to_segment(px, py, ax, ay, bx, by):
    """Euclidean distance in metres from point P to line segment AB."""
    abx, aby = bx - ax, by - ay
    apx, apy = px - ax, py - ay
    ab_len_sq = abx * abx + aby * aby
    if ab_len_sq < 1e-6:
        return math.hypot(apx, apy)
    t = max(0.0, min(1.0, (apx * abx + apy * aby) / ab_len_sq))
    proj_x, proj_y = ax + t * abx, ay + t * aby
    return math.hypot(px - proj_x, py - proj_y)


def get_named_highways_with_geom(lat, lon, half_m=1200):
    """
    Queries Overpass for named highways with polyline geometry within the bounding box.
    Capped at 4.0s timeout. On any failure/timeout, gracefully returns an empty list.
    """
    cache_key = f"{round(lat, 2)}_{round(lon, 2)}"
    if cache_key in _OVERPASS_CACHE:
        return _OVERPASS_CACHE[cache_key]

    d_lat = half_m / 110540
    d_lon = half_m / (111320 * math.cos(math.radians(lat)))
    bbox = f"{lat - d_lat:.5f},{lon - d_lon:.5f},{lat + d_lat:.5f},{lon + d_lon:.5f}"
    query = f"""
    [out:json][timeout:4];
    way["highway"]["name"]({bbox});
    out geom;
    """
    url = "https://overpass-api.de/api/interpreter"
    req = urllib.request.Request(
        url,
        data=urllib.parse.urlencode({"data": query}).encode(),
        headers={"User-Agent": "AerFlow/1.0", "Content-Type": "application/x-www-form-urlencoded"}
    )
    highways = []
    try:
        with urllib.request.urlopen(req, timeout=4.0) as r:
            data = json.loads(r.read())
            for el in data.get("elements", []):
                name = el.get("tags", {}).get("name")
                geom = el.get("geometry", [])
                if name and len(geom) >= 2:
                    highways.append({
                        "name": name,
                        "class": el.get("tags", {}).get("highway", "street"),
                        "geom": [(pt["lat"], pt["lon"]) for pt in geom]
                    })
    except Exception as e:
        print(f"Overpass polyline lookup fallback (HTTP/timeout): {e}")

    _OVERPASS_CACHE[cache_key] = highways
    return highways


def match_segments_to_named_roads(segments, center_lat, center_lon, selected_ids=None):
    """
    Matches TomTom segments to Overpass polylines.
    Groups segments by road name and produces a compact list (capped at 20 roads) for the LLM.
    """
    selected_ids = set(selected_ids or [])
    highways = get_named_highways_with_geom(center_lat, center_lon)

    # Convert highway polylines to local metres relative to center
    hw_local = []
    for h in highways:
        pts_m = []
        for p_lat, p_lon in h["geom"]:
            dy = (p_lat - center_lat) * 110540
            dx = (p_lon - center_lon) * 111320 * math.cos(math.radians(center_lat))
            pts_m.append((dx, dy))
        hw_local.append({"name": h["name"], "class": h["class"], "pts": pts_m})

    name_to_ids = {}
    road_classes = {}
    unnamed_by_class = {}

    for s in segments:
        s_id = s["id"]
        coords = s.get("xy", [])
        if not coords:
            continue
        mid = coords[len(coords) // 2]
        s_lon, s_lat = mid[0], mid[1]
        s_dx = (s_lon - center_lon) * 111320 * math.cos(math.radians(center_lat))
        s_dy = (s_lat - center_lat) * 110540
        s_class = s.get("c", "street").replace("_link", "")

        best_name = None
        min_dist = 45.0  # 45 metres max distance from segment midpoint to highway polyline

        for h in hw_local:
            pts = h["pts"]
            for i in range(len(pts) - 1):
                d = dist_point_to_segment(s_dx, s_dy, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])
                if d < min_dist:
                    min_dist = d
                    best_name = h["name"]

        if best_name:
            name_to_ids.setdefault(best_name, []).append(s_id)
            road_classes[best_name] = s_class
        else:
            unnamed_by_class.setdefault(s_class, []).append(s_id)

    # Compact candidate list
    candidates = []
    # 1. Named roads sorted by piece count
    for name, ids in sorted(name_to_ids.items(), key=lambda x: len(x[1]), reverse=True)[:18]:
        candidates.append({
            "name": name,
            "class": road_classes.get(name, "road"),
            "segment_ids": sorted(ids)
        })

    # 2. Major unnamed roads fallback
    for cls in ("trunk", "primary", "secondary"):
        u_ids = unnamed_by_class.get(cls, [])
        if u_ids and len(candidates) < 22:
            candidates.append({
                "name": f"Unnamed {cls.title()} road",
                "class": cls,
                "segment_ids": sorted(u_ids[:6])
            })

    # 3. Selected roads if provided
    selected_candidates = []
    if selected_ids:
        selected_candidates.append({
            "name": "User-selected road(s)",
            "segment_ids": sorted(list(selected_ids))
        })

    return candidates, selected_candidates
