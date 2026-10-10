import json
import math
import urllib.parse
import urllib.request

import settings

LAT, LON = settings.CENTER
url = "https://api.openaq.org/v3/locations?" + urllib.parse.urlencode(
    {"coordinates": f"{LAT},{LON}", "radius": 25000, "parameters_id": 2, "limit": 100})
req = urllib.request.Request(url, headers={"X-API-Key": settings.OPENAQ_KEY})
results = json.load(urllib.request.urlopen(req, timeout=30)).get("results", [])


def km(lat, lon):
    dy, dx = (lat - LAT) * 110.54, (lon - LON) * 111.32 * math.cos(math.radians(LAT))
    return math.hypot(dx, dy)


rows = []
for loc in results:
    c = loc["coordinates"]
    sensors = [s for s in loc.get("sensors", []) if (s.get("parameter") or {}).get("id") == 2]
    last = (loc.get("datetimeLast") or {}).get("utc")
    rows.append((km(c["latitude"], c["longitude"]), loc["id"], loc.get("name"),
                 c["latitude"], c["longitude"], [s["id"] for s in sensors],
                 [(s["parameter"].get("units")) for s in sensors], last))
for r in sorted(rows)[:15]:
    print(f"{r[0]:5.1f} km | location_id={r[1]} | {r[2]} | lat={r[3]:.4f} lon={r[4]:.4f} "
          f"| pm25_sensor_id={r[5]} units={r[6]} | last update {r[7]}")
if not rows:
    print("No PM2.5 stations within 25 km on OpenAQ.")
