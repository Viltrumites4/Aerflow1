"""Usage: python tools/fit.py [--write]
Fits  station_pm25 = bg + k * traffic_index_at_station  on the first 70% of the data,
tests on the last 30%, and compares with 'same hour yesterday'."""
import datetime as dt
import json
import os
import sys

import boto3
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "engine"))
import model as M          # noqa: E402
import settings            # noqa: E402

s3 = boto3.client("s3", region_name=settings.REGION)
keys = []
for page in s3.get_paginator("list_objects_v2").paginate(Bucket=settings.BUCKET, Prefix="snapshots/"):
    keys += [o["Key"] for o in page.get("Contents", [])]

rows, seen = [], set()
for key in sorted(keys):
    snap = json.loads(s3.get_object(Bucket=settings.BUCKET, Key=key)["Body"].read())
    st, area = snap.get("station"), snap["areas"].get("station")
    if not st or not area or not st.get("datetime_utc") or st["datetime_utc"] in seen:
        continue
    src = M.build_sources(area["segments"], (area["lat"], area["lon"]))
    if len(src[0]) == 0:
        continue
    seen.add(st["datetime_utc"])
    idx = float(M.traffic_index(np.array([[0.0, 0.0]]), src, snap["wind"]["u"], snap["wind"]["dir_from"])[0])
    t = dt.datetime.fromisoformat(st["datetime_utc"].replace("Z", "+00:00"))
    rows.append((t, idx, st["pm25"]))
rows.sort()
print(f"{len(rows)} usable hourly records")
if len(rows) < 48:
    sys.exit("Need at least ~48 (two days). Let the collector run longer.")

cut = int(len(rows) * 0.7)
tr, te = rows[:cut], rows[cut:]
k, bg = np.polyfit([r[1] for r in tr], [r[2] for r in tr], 1)
print(f"fit on {len(tr)} records:  bg = {bg:.1f},  k = {k:.2f}")
if k <= 0:
    print("WARNING: k <= 0 means traffic index does not explain station PM2.5 here. Do not write it.")

times = [r[0] for r in rows]
err_m, err_y, err_c = [], [], []
mean_tr = float(np.mean([r[2] for r in tr]))
for t, idx, y in te:
    j = min(range(len(rows)), key=lambda i: abs(times[i] - (t - dt.timedelta(hours=24))))
    if abs(times[j] - (t - dt.timedelta(hours=24))) > dt.timedelta(minutes=45):
        continue
    err_m.append(bg + k * idx - y)
    err_y.append(rows[j][2] - y)
    err_c.append(mean_tr - y)
rmse = lambda e: float(np.sqrt(np.mean(np.square(e)))) if e else float("nan")
print(f"TEST on {len(err_m)} records, RMSE (ug/m3):")
print(f"  model                 {rmse(err_m):.1f}")
print(f"  same hour yesterday   {rmse(err_y):.1f}")
print(f"  training mean         {rmse(err_c):.1f}")
print("Verdict:", "model beats yesterday" if rmse(err_m) < rmse(err_y) else
      "model does NOT beat yesterday - report relative changes only, say so in the video")

if "--write" in sys.argv and k > 0:
    s3.put_object(Bucket=settings.BUCKET, Key="config/calibration.json", ContentType="application/json",
                  Body=json.dumps({"k": float(k), "bg": float(bg),
                                   "note": f"fitted on {len(tr)} records, test RMSE {rmse(err_m):.1f}"}))
    print("written to S3 config/calibration.json")
