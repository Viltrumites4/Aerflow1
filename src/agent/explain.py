"""Strict numerical validation and narrative generation for scenario results."""
import re


def generate_deterministic_summary(res):
    """Fallback narrative adhering strictly to verified facts."""
    mean = res.get("area", {}).get("mean_change", 0.0)
    closed_m = res.get("closed_m", 0)
    direction = "decreased" if mean < 0 else "increased"
    is_diversion = res.get("receiving_pieces", 0) > 0 or len(res.get("target_ids", [])) > 0
    action_type = "Simulated diversion" if is_diversion else "Simulated closure"

    receptors = res.get("receptors", [])
    inside = [r for r in receptors if r.get("inside_area")]
    improved = [r for r in inside if r.get("delta", 0) <= -0.5]
    worse = [r for r in inside if r.get("delta", 0) >= 0.5]

    summary = f"{action_type} of {closed_m}m of road. Area-wide PM2.5 {direction} by {abs(mean):.1f} µg/m³. "
    if improved:
        best = min(improved, key=lambda x: x["delta"])
        summary += f"{len(improved)} receptors improved, led by {best['name']} ({best['delta']:+.1f} µg/m³). "
    if worse:
        summary += f"{len(worse)} receptors near receiving roads saw increased exposure. "
    summary += "Estimates are relative and depend on the calibration status shown."
    return summary


def validate_and_explain(res, llm_narrative):
    """
    Validates that every number in the LLM narrative exists in the scenario JSON.
    Uses regex that avoids partial word matching, includes counts/percentages,
    and checks floating point tolerances.
    """
    if not llm_narrative or not isinstance(llm_narrative, str):
        return generate_deterministic_summary(res)

    # 1. Build list of valid numbers (floats and ints)
    valid_nums = set()

    # Area numbers
    area = res.get("area", {})
    for k in ("mean_change", "baseline_mean"):
        if k in area and area[k] is not None:
            valid_nums.add(float(area[k]))
            valid_nums.add(abs(float(area[k])))
    for sub in ("best", "worst"):
        if sub in area and "delta" in area[sub]:
            valid_nums.add(float(area[sub]["delta"]))
            valid_nums.add(abs(float(area[sub]["delta"])))

    # Road metrics & counts
    for k in ("closed_pieces", "closed_m", "receiving_pieces", "moved_pct"):
        if k in res and res[k] is not None:
            valid_nums.add(float(res[k]))
    if "receiving_load_factor" in res and res["receiving_load_factor"] is not None:
        valid_nums.add(float(res["receiving_load_factor"]))

    # Receptors
    receptors = res.get("receptors", [])
    inside = [r for r in receptors if r.get("inside_area")]
    improved = [r for r in inside if r.get("delta", 0) <= -0.5]
    worse = [r for r in inside if r.get("delta", 0) >= 0.5]

    valid_nums.add(float(len(receptors)))
    valid_nums.add(float(len(inside)))
    valid_nums.add(float(len(improved)))
    valid_nums.add(float(len(worse)))

    for r in receptors:
        for k in ("delta", "pm_before", "pm_after", "aqi_before", "aqi_after"):
            if k in r and r[k] is not None:
                valid_nums.add(float(r[k]))
                valid_nums.add(abs(float(r[k])))

    # 2. Sanitize narrative text to remove known non-numeric tokens
    # Remove units and identifiers before matching
    text = re.sub(r'(?i)\b(pm2\.5|pm10|no2|co2|co|202\d|\d{1,2}:\d{2})\b', '', llm_narrative)
    # Strip unit suffixes attached to numbers: "420m" -> "420 ", "50%" -> "50 "
    text = re.sub(r'(?<=\d)(?:m|km|%|ug/m3|µg/m³)\b', ' ', text)

    # 3. Extract candidate numbers using lookaround that does not split inside words
    tokens = re.findall(r'(?<![\w.])[-+]?\d+(?:\.\d+)?(?![\w])', text)

    for tok in tokens:
        try:
            val = float(tok)
        except ValueError:
            continue

        # Zero is always allowed
        if abs(val) < 1e-4:
            continue

        # Check against valid numbers within precision tolerance
        match_found = False
        for v in valid_nums:
            if abs(val - v) <= 0.06 or abs(val - round(v)) <= 0.01:
                match_found = True
                break
        if not match_found:
            print(f"Validation failed: number {val} in narrative '{tok}' is not in scenario JSON.")
            return generate_deterministic_summary(res)

    return llm_narrative
