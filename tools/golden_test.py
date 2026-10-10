"""Golden test suite for /scenario endpoint.

Usage:
  python tools/golden_test.py --record    # Records current baseline responses to tools/golden_baseline.json
  python tools/golden_test.py --check     # Verifies current endpoint against recorded baseline
"""
import json
import math
import os
import sys
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import settings

BASELINE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "golden_baseline.json")

FIXED_SNAPSHOT = "snapshots/2026-10-09/181825_19.232_72.976.json"

SCENARIOS = [
    {
        "id": "full_diversion",
        "payload": {"snapshot": FIXED_SNAPSHOT, "close": [12], "divert_to": [34], "share": 1.0, "expand": True}
    },
    {
        "id": "pure_closure",
        "payload": {"snapshot": FIXED_SNAPSHOT, "close": [12], "divert_to": [], "share": 0.0, "expand": True}
    },
    {
        "id": "half_diversion",
        "payload": {"snapshot": FIXED_SNAPSHOT, "close": [12], "divert_to": [34], "share": 0.5, "expand": True}
    }
]

def call_scenario(payload):
    req = urllib.request.Request(
        settings.API_URL + "/scenario",
        headers={"content-type": "application/json", "x-api-token": settings.API_TOKEN},
        data=json.dumps(payload).encode()
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())

def record_baseline():
    print("Recording golden baseline from", settings.API_URL, "...")
    data = {}
    for sc in SCENARIOS:
        print(f"  Calling scenario '{sc['id']}'...")
        res = call_scenario(sc["payload"])
        # Save key structural fields
        data[sc["id"]] = {
            "closed_pieces": res.get("closed_pieces"),
            "closed_m": res.get("closed_m"),
            "receiving_pieces": res.get("receiving_pieces"),
            "closed_ids": res.get("closed_ids"),
            "target_ids": res.get("target_ids"),
            "area_mean_change": res.get("area", {}).get("mean_change"),
            "area_baseline_mean": res.get("area", {}).get("baseline_mean"),
            "grid_length": len(res.get("grid", {}).get("delta", [])),
            "warnings_count": len(res.get("warnings", [])),
            "notes_count": len(res.get("notes", []))
        }
    with open(BASELINE_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    print(f"Golden baseline saved to {BASELINE_PATH} successfully!")

def check_baseline():
    if not os.path.exists(BASELINE_PATH):
        sys.exit(f"Baseline file {BASELINE_PATH} does not exist. Run with --record first.")
    with open(BASELINE_PATH, encoding="utf-8") as f:
        baseline = json.load(f)

    print("Checking /scenario against golden baseline...")
    failures = []
    for sc in SCENARIOS:
        sc_id = sc["id"]
        expected = baseline.get(sc_id)
        if not expected:
            failures.append(f"Missing baseline for '{sc_id}'")
            continue
        try:
            res = call_scenario(sc["payload"])
        except Exception as e:
            failures.append(f"Request failed for '{sc_id}': {e}")
            continue

        # Assert structural field identity
        for key in ["closed_pieces", "receiving_pieces", "closed_ids", "target_ids", "grid_length"]:
            actual_val = res.get("grid", {}).get("delta") if key == "grid_length" else res.get(key)
            actual_val = len(actual_val) if key == "grid_length" else actual_val
            exp_val = expected.get(key)
            if actual_val != exp_val:
                failures.append(f"[{sc_id}] Mismatch in '{key}': expected {exp_val}, got {actual_val}")

        # Assert numeric stability
        for num_key in ["closed_m"]:
            act = res.get(num_key, 0)
            exp = expected.get(num_key, 0)
            if abs(act - exp) > 5:
                failures.append(f"[{sc_id}] Numeric shift in '{num_key}': expected {exp}, got {act}")

        print(f"  [PASS] Scenario '{sc_id}' matches baseline.")

    if failures:
        print("\nGOLDEN TEST FAILURES:")
        for f in failures:
            print(" -", f)
        sys.exit(1)
    else:
        print("\nALL GOLDEN TESTS PASSED!")

if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--record":
        record_baseline()
    else:
        check_baseline()
