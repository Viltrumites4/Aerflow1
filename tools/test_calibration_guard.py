"""Tests the calibration guard cases in isolation, including bg isolation."""
import math
import numpy as np

HOTSPOT_ADD_PM25 = 25.0

def evaluate_calibration(cal, center_lat, center_lon, g0):
    """
    Guard rule:
    Apply calibration.json only if:
      1. Carries lat and lon
      2. Distance <= 3000 m (3 km) from (center_lat, center_lon)
      3. Implied increment k * p95(g0) is between 3.0 and 100.0 ug/m3
    Returns:
      (k, bg_or_None, mode)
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

    # C is in (lat, lon) order: dy uses lat, dx uses lon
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


# Synthetic g0 distribution where p95 ~ 57.0
np.random.seed(42)
g0 = np.linspace(0, 60, 100)
p95 = float(np.percentile(g0, 95))
center_lat, center_lon = 28.6139, 77.2090
cams_bg = 45.0

cases = [
    ("1. No file", None, False, None),
    ("2. Near and sensible", {"lat": 28.6150, "lon": 77.2100, "k": 0.4, "bg": 38.0}, True, 38.0),
    ("3. Near and tiny (today's bug)", {"lat": 28.6150, "lon": 77.2100, "k": 0.01, "bg": 40.0}, False, None),
    ("4. Near and huge", {"lat": 28.6150, "lon": 77.2100, "k": 3.0, "bg": 40.0}, False, None),
    ("5. Far (Mumbai cal on Delhi)", {"lat": 19.2322, "lon": 72.9761, "k": 0.4, "bg": 90.0}, False, None),
    ("6. Current S3 file (no lat/lon)", {"k": 0.01, "bg": 90.0}, False, None),
    ("7. Far with bg must not pollute", {"lat": 19.2322, "lon": 72.9761, "k": 0.4, "bg": 85.0}, False, None),
]

all_passed = True
for name, cal_obj, should_accept, expected_bg in cases:
    k_res, bg_res, mode_res = evaluate_calibration(cal_obj, center_lat, center_lon, g0)
    accepted = mode_res.startswith("calibrated")
    passed_status = (accepted == should_accept)
    passed_bg = (bg_res == expected_bg)
    passed = passed_status and passed_bg
    if not passed:
        all_passed = False
    status = "PASS" if passed else "FAIL"
    # Resolve final bg as engine would
    effective_bg = bg_res if bg_res is not None else cams_bg
    print(f"[{status}] {name:32} -> accepted={accepted:5} | bg={effective_bg} (cal_bg={bg_res}) | mode='{mode_res}'")

if all_passed:
    print("\nALL CALIBRATION & BACKGROUND GUARD CASES PASSED!")
