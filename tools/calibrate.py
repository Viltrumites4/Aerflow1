"""Usage: python tools/calibrate.py 70     (70 = a real PM2.5 reading near the target, ug/m3)"""
import json
import os
import sys

import boto3
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "engine"))
import model as M          # noqa: E402
import settings            # noqa: E402

pm = float(sys.argv[1])
s3 = boto3.client("s3", region_name=settings.REGION)
snap = json.loads(s3.get_object(Bucket=settings.BUCKET, Key="latest.json")["Body"].read())
a = snap["areas"]["target"]
c = (a["lat"], a["lon"])
src = M.build_sources(a["segments"], c)
idx = float(M.traffic_index(np.array([[0.0, 0.0]]), src, snap["wind"]["u"], snap["wind"]["dir_from"])[0])
bg = snap["cams_pm25"]
print(f"snapshot {snap['time_ist']} IST | traffic index at centre {idx:.3f} | CAMS background {bg:.1f}")
if idx < 1e-6 or pm <= bg:
    sys.exit("Cannot calibrate: reading must be above the CAMS background and the centre must be near roads.")
k = (pm - bg) / idx
s3.put_object(Bucket=settings.BUCKET, Key="config/calibration.json", ContentType="application/json",
              Body=json.dumps({"k": k, "bg": bg, "lat": a["lat"], "lon": a["lon"],
                               "note": f"single reading {pm} at {snap['time_ist']} IST"}))
print(f"saved k = {k:.3f}  (the engine will use it from now on, within ~1 minute)")
