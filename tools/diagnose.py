"""Checks the DEPLOYED engine and prints what is really happening.

Usage:  python tools/diagnose.py                  (Delhi)
        python tools/diagnose.py 19.2322 72.9761  (any lat lon)
"""
import json
import math
import sys
import urllib.error
import urllib.request

import settings

LAT = float(sys.argv[1]) if len(sys.argv) > 2 else 28.6139
LON = float(sys.argv[2]) if len(sys.argv) > 2 else 77.2090


def call(method, path, body=None):
    req = urllib.request.Request(
        settings.API_URL + path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"content-type": "application/json", "x-api-token": settings.API_TOKEN})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")


print(f"\n== 1. Snapshot for {LAT}, {LON}")
code, snap = call("GET", f"/snapshot?lat={LAT}&lon={LON}")
if code != 200:
    sys.exit(f"snapshot failed: {code} {snap}")
segs, c = snap["segments"], snap["center"]
print(f"   key {snap['key']} | {len(segs)} road pieces | centre {c['lat']}, {c['lon']}")


def m(lon, lat):
    return ((lon - c["lon"]) * 111320 * math.cos(math.radians(c["lat"])), (lat - c["lat"]) * 110540)


def length(s):
    p = [m(*q) for q in s["xy"]]
    return sum(math.dist(p[i], p[i + 1]) for i in range(len(p) - 1))


def mid(s):
    return m(*s["xy"][len(s["xy"]) // 2])


base = lambda s: s["c"].replace("_link", "")
near = [s for s in segs if base(s) in ("primary", "secondary", "trunk") and math.hypot(*mid(s)) < 600]
close = max(near or segs, key=length)
cm = mid(close)
cands = [s for s in segs if base(s) in ("trunk", "primary", "secondary", "tertiary") and s["id"] != close["id"]
         and 250 < math.dist(mid(s), cm) < 900]
recv = max(cands or segs, key=length)
print(f"   test close piece {close['id']} ({close['c']}, {length(close):.0f} m), "
      f"test receiving piece {recv['id']} ({recv['c']}, {length(recv):.0f} m)")

print("\n== 2. Does the engine grow one clicked piece into the whole road?")
rows = {}
for expand in (True, False):
    code, r = call("POST", "/scenario", {"snapshot": snap["key"], "close": [close["id"]],
                                          "divert_to": [recv["id"]], "share": 1.0, "expand": expand})
    if code != 200:
        print(f"   expand={expand}: HTTP {code} {r}")
        continue
    rows[expand] = r
    print(f"   expand={expand!s:5} | closed {r['closed_pieces']:3d} pieces {r['closed_m']:5d} m | "
          f"receiving {r['receiving_pieces']:3d} pieces | load x{r.get('receiving_load_factor')} | "
          f"best {r['area']['best']['delta']:+.1f} worst {r['area']['worst']['delta']:+.1f}")
if len(rows) == 2:
    a, b = rows[True], rows[False]
    if (a["closed_pieces"], a["receiving_pieces"]) == (b["closed_pieces"], b["receiving_pieces"]):
        print("   >> PROBLEM: same counts with and without expand. The deployed engine is NOT growing roads")
        print("      (old code deployed, or expand_road is not applied to the closed AND the receiving set).")
    else:
        print(f"   OK: closed {b['closed_pieces']} -> {a['closed_pieces']}, receiving {b['receiving_pieces']} -> {a['receiving_pieces']}")

print("\n== 3. Which places does the engine report on?")
mine = [{"name": "Test A", "kind": "school", "lat": c["lat"], "lon": c["lon"]},
        {"name": "Test B", "kind": "hospital", "lat": c["lat"] + 0.002, "lon": c["lon"] + 0.002}]
code, r = call("POST", "/scenario", {"snapshot": snap["key"], "close": [close["id"]], "divert_to": [recv["id"]],
                                      "share": 1.0, "receptors": mine})
print("   sent    :", [x["name"] for x in mine])
print("   returned:", [x["name"] for x in r.get("receptors", [])])
code, r = call("POST", "/scenario", {"snapshot": snap["key"], "close": [close["id"]], "divert_to": [recv["id"]],
                                      "share": 1.0})
names = [x["name"] for x in r.get("receptors", [])]
print("   sent none, engine used:", names)
if any(w in n.lower() for n in names for w in ("hospital", "school", "town hall", "park")):
    print("   >> PROBLEM: the engine invents places. Delete that code; places must come from the page (OpenStreetMap).")

print("\n== 4. Typed coordinates far from any road must be rejected")
pts = [m(*q) for s in segs for q in s["xy"]]
far = None
for gx in range(-900, 901, 100):
    for gy in range(-900, 901, 100):
        if min(math.dist((gx, gy), p) for p in pts) >= 250:
            far = (gx, gy)
            break
    if far:
        break
if far:
    lat = c["lat"] + far[1] / 110540
    lon = c["lon"] + far[0] / (111320 * math.cos(math.radians(c["lat"])))
    code, r = call("POST", "/scenario", {"snapshot": snap["key"], "close": [f"{lat:.5f},{lon:.5f}"],
                                          "divert_to": [], "share": 1.0})
    print(f"   point >=250 m from any road -> HTTP {code}: {str(r.get('error', 'closed something!'))[:110]}")
    if code == 200:
        print("   >> PROBLEM: it snapped across 250 m of nothing. Lower the snap radius (40 m is a good value).")
else:
    print("   (no point 250 m from every road in this area; skipped)")
print()

print("== 5. Is the impact real? (pure closure, nothing diverted)")
code, r = call("POST", "/scenario", {"snapshot": snap["key"], "close": [close["id"]], "divert_to": [], "share": 0.0})
if code != 200:
    print(f"   HTTP {code} {r}")
else:
    g = r["grid"]
    d, pb = g["delta"], g["pm_before"]
    big = sum(1 for v in d if abs(v) > 1)
    print(f"   scale: {r['mode']}")
    print(f"   PM2.5 before, over the map : min {min(pb):.1f}  max {max(pb):.1f}  (mean {r['area']['baseline_mean']})")
    print(f"   change over the map        : min {min(d):+.2f}  max {max(d):+.2f}  mean {sum(d) / len(d):+.3f}  "
          f"cells changing >1 ug/m3: {big} of {len(d)}")
    print(f"   engine says best {r['area']['best']['delta']:+.1f} / worst {r['area']['worst']['delta']:+.1f}")
    if max(pb) - min(pb) < 2:
        print("   >> PROBLEM: traffic adds almost nothing to PM2.5 anywhere (range < 2). The scale k is tiny or the")
        print("      traffic index is ~0. Look at config/calibration.json (see the aws s3 cp command).")
    elif big == 0:
        print("   >> PROBLEM: PM2.5 varies across the map but closing a road moves nothing by 1 ug/m3.")
        print("      The change grid is probably not built from the right arrays (check the d / delta variables).")
    if abs(r["area"]["best"]["delta"] - min(d)) > 0.15 or abs(r["area"]["worst"]["delta"] - max(0, max(d))) > 0.15:
        print("   >> PROBLEM: best/worst do not match the map's own min/max. They are read from the wrong array.")
print()

