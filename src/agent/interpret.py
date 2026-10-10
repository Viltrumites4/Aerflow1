"""Natural language scenario interpretation via Groq openai/gpt-oss-120b."""
import json
import os
import urllib.error
import urllib.request

GROQ_KEY = os.environ.get("GROQ_API_KEY", "")

PROMPT_TEMPLATE = """You are AerFlow's Traffic Scenario Interpreter.
Translate user text into a structured traffic scenario.

AVAILABLE ROAD CANDIDATES:
{candidates_json}

USER SELECTED ROADS (from map click):
{selected_roads_json}

ACTIVE RECEPTORS (places nearby):
{receptors_json}

STRICT CLOSED-WORLD RULES:
1. You may ONLY output segment IDs that appear in the 'segment_ids' lists of AVAILABLE ROAD CANDIDATES or USER SELECTED ROADS.
2. In a diversion ('from Road A to Road B'): Road A goes into 'close_ids' (the road losing traffic), and Road B goes into 'divert_to_ids' (the road receiving traffic).
3. If the user refers to 'this road', 'the selected road(s)', or 'here', copy the segment IDs from USER SELECTED ROADS into 'close_ids'.
4. When a candidate name is referenced, copy its 'segment_ids' into close_ids or divert_to_ids.
5. If the user query is ambiguous, set 'question' asking for clarification instead of guessing.
6. Allowed actions: 'divert', 'close'.
7. Allowed vehicle_class: 'truck', 'car', '2w', 'bus', or null (for all vehicles).
8. share: fraction from 0.0 to 1.0 of traffic to move (default 1.0, e.g. 'half' = 0.5).
9. Respond ONLY with valid JSON matching:
{{
  "action": "divert" | "close",
  "close_ids": [int, ...],
  "divert_to_ids": [int, ...],
  "share": float,
  "vehicle_class": "truck" | "car" | "2w" | "bus" | null,
  "receptors": ["Receptor Name", ...],
  "question": null | "string",
  "summary": "Brief 1-sentence confirmation of what was understood"
}}
"""


def call_groq_json(system_prompt, user_text, timeout=10.0):
    """Calls Groq openai/gpt-oss-120b. Gracefully handles 429 rate limits and HTTP errors."""
    if not GROQ_KEY:
        return {"error": "GROQ_API_KEY is not configured in Lambda environment."}

    body = {
        "model": "openai/gpt-oss-120b",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_text[:300]}  # 300 char safety cap
        ],
        "temperature": 0.1,
        "response_format": {"type": "json_object"}
    }
    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={
            "Authorization": f"Bearer {GROQ_KEY}",
            "Content-Type": "application/json",
            "User-Agent": "AerFlow/1.0"
        },
        data=json.dumps(body).encode()
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            res = json.loads(r.read())
            content = res["choices"][0]["message"]["content"]
            return json.loads(content)
    except urllib.error.HTTPError as e:
        if e.code == 429:
            return {"error": "Groq rate limit reached. Please try again in a few seconds or click roads directly."}
        return {"error": f"AI model service temporarily unavailable (HTTP {e.code})."}
    except Exception as e:
        return {"error": f"AI model request failed: {str(e)}"}


def validate_interpret_result(llm_res, candidate_ids, selected_ids):
    """
    Validates model output against candidate IDs and schema.
    Returns clarifying question if any ID was invalid or if action requires missing targets.
    """
    if "error" in llm_res:
        return llm_res

    # If the model itself asked a clarifying question, return it
    if llm_res.get("question"):
        return {
            "question": llm_res["question"],
            "action": llm_res.get("action", "close"),
            "close_ids": [],
            "divert_to_ids": [],
            "summary": "Clarification needed."
        }

    allowed_ids = set(int(i) for i in candidate_ids) | set(int(i) for i in selected_ids)

    # 1. Action validation
    action = llm_res.get("action", "close")
    if action not in ("divert", "close"):
        action = "close"

    # 2. Extract and check integer IDs
    def extract_ids(raw_list):
        clean = []
        for it in raw_list or []:
            try:
                clean.append(int(it))
            except (ValueError, TypeError):
                return None, False
        return clean, True

    close_ids, ok_c = extract_ids(llm_res.get("close_ids"))
    divert_ids, ok_d = extract_ids(llm_res.get("divert_to_ids"))

    if not ok_c or not ok_d:
        return {
            "question": "I could not resolve the specific road pieces. Please select the target road on the map.",
            "close_ids": [],
            "divert_to_ids": []
        }

    # If any returned ID is NOT in the allowed set, return a question instead of silently dropping
    invalid_close = [i for i in close_ids if i not in allowed_ids]
    invalid_divert = [i for i in divert_ids if i not in allowed_ids]

    if invalid_close or not close_ids:
        return {
            "question": "I couldn't identify the road to close from available streets. Please click the road on the map or state its name clearly.",
            "close_ids": [],
            "divert_to_ids": []
        }

    if action == "divert" and (invalid_divert or not divert_ids):
        return {
            "question": "Which road should take the diverted traffic? Please specify a receiving road or select it on the map.",
            "close_ids": close_ids,
            "divert_to_ids": []
        }

    # 3. Share validation
    try:
        share = max(0.0, min(1.0, float(llm_res.get("share", 1.0))))
    except (ValueError, TypeError):
        share = 1.0

    # 4. Vehicle class validation
    v_class = llm_res.get("vehicle_class")
    if v_class not in ("truck", "car", "2w", "bus", None):
        v_class = None

    # 5. Summary validation
    summary = llm_res.get("summary")
    if not summary:
        v_label = f"{v_class}s" if v_class else "traffic"
        if action == "divert":
            summary = f"Divert {round(share * 100)}% of {v_label} onto receiving roads."
        else:
            summary = f"Close selected roads to {v_label}."

    return {
        "action": action,
        "close_ids": sorted(close_ids),
        "divert_to_ids": sorted(divert_ids),
        "share": share,
        "vehicle_class": v_class,
        "receptors": llm_res.get("receptors", []),
        "question": None,
        "summary": summary
    }
