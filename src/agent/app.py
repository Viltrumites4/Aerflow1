"""Agent Lambda: routes /interpret, /explain, and /chat using Groq openai/gpt-oss-120b."""
import json
import os
import traceback

import boto3

import explain
import interpret
import road_names

LAMBDA = boto3.client("lambda")
ENGINE = os.environ.get("ENGINE_FUNCTION", "")
API_TOKEN = os.environ.get("API_TOKEN", "")


def reply(code, obj):
    return {
        "statusCode": code,
        "headers": {
            "content-type": "application/json",
            "access-control-allow-origin": "*",
            "access-control-allow-headers": "content-type,x-api-token"
        },
        "body": json.dumps(obj)
    }


def call_engine(route, payload=None, qs=None):
    """Invokes the Engine Lambda directly."""
    event = {
        "routeKey": route,
        "body": json.dumps(payload) if payload is not None else None,
        "queryStringParameters": qs or {}
    }
    out = LAMBDA.invoke(FunctionName=ENGINE, Payload=json.dumps(event).encode())
    reply_payload = json.loads(out["Payload"].read())
    if "body" not in reply_payload:
        raise RuntimeError(f"engine crashed: {reply_payload}")
    data = json.loads(reply_payload["body"])
    if reply_payload["statusCode"] != 200:
        raise RuntimeError(data.get("error", "engine error"))
    return data


def handle_interpret(body):
    text = (body.get("text") or "").strip()
    if not text:
        return reply(400, {"error": "Missing 'text' field in interpret request."})

    lat = float(body.get("lat", 28.6139))
    lon = float(body.get("lon", 77.2090))
    selected_ids = [int(i) for i in (body.get("selected_ids") or [])]

    # 1. Segments: use client-provided segments if present, or fetch from engine
    segments = body.get("segments")
    receptors = body.get("places")
    if not segments:
        try:
            snap = call_engine("GET /snapshot")
            segments = snap.get("segments", [])
            if not receptors:
                receptors = snap.get("places", [])
        except Exception as e:
            print("Engine snapshot fetch error:", e)
            segments = []
    if receptors is None:
        receptors = []
    if segments is None:
        segments = []

    # 2. Extract and match road names using Overpass polyline matcher
    candidates, selected_candidates = road_names.match_segments_to_named_roads(
        segments, lat, lon, selected_ids=selected_ids
    )

    # 3. Assemble closed-world candidate ID set
    all_candidate_ids = set()
    for c in candidates:
        all_candidate_ids.update(c.get("segment_ids", []))
    for s in selected_candidates:
        all_candidate_ids.update(s.get("segment_ids", []))

    # 4. Prompt Groq openai/gpt-oss-120b
    prompt = interpret.PROMPT_TEMPLATE.format(
        candidates_json=json.dumps(candidates),
        selected_roads_json=json.dumps(selected_candidates),
        receptors_json=json.dumps([{"name": r.get("name", "Unknown"), "kind": r.get("kind", "")} for r in receptors[:10] if isinstance(r, dict)])
    )

    raw_res = interpret.call_groq_json(prompt, text, timeout=10.0)

    # 5. Server-side validation
    validated = interpret.validate_interpret_result(raw_res, all_candidate_ids, selected_ids)
    return reply(200, validated)


def handle_explain(body):
    res = body.get("scenario_result")
    if not res:
        return reply(400, {"error": "Missing 'scenario_result' field."})

    narrative = body.get("narrative")
    if not narrative:
        # Prompt Groq to explain the scenario result
        explain_prompt = (
            "You are an air quality twin explainer. Summarize this scenario impact in under 90 words. "
            "Cite ONLY numbers that appear in the JSON. Never invent figures. "
            "State who got cleaner and who got dirtier air."
        )
        groq_out = interpret.call_groq_json(
            explain_prompt,
            json.dumps({
                "closed_m": res.get("closed_m"),
                "mean_change": res.get("area", {}).get("mean_change"),
                "receptors": res.get("receptors", [])[:8],
                "mode": res.get("mode")
            }),
            timeout=10.0
        )
        narrative = groq_out.get("summary") or groq_out.get("reply") or groq_out.get("explanation") or ""

    # Validate numbers against scenario JSON
    validated_text = explain.validate_and_explain(res, narrative)
    return reply(200, {"explanation": validated_text})


def handle_chat(body):
    # Keep chat backwards compatible or redirect to interpret
    msg = (body.get("message") or "").strip()
    if not msg:
        return reply(400, {"error": "Empty message."})
    
    chat_prompt = "You are Aerflow's assistant. Provide a helpful, concise answer under 80 words."
    res = interpret.call_groq_json(chat_prompt, msg, timeout=10.0)
    answer = res.get("summary") or res.get("reply") or res.get("message") or "I am ready to simulate traffic what-ifs."
    return reply(200, {"reply": answer})


def lambda_handler(event, context):
    headers = event.get("headers") or {}
    # Authentication check
    if headers.get("x-api-token") != API_TOKEN:
        return reply(401, {"error": "missing or wrong x-api-token"})

    route = event.get("routeKey", "")
    body = json.loads(event.get("body") or "{}")

    try:
        if route == "POST /interpret" or (not route and "text" in body):
            return handle_interpret(body)
        elif route == "POST /explain" or (not route and "scenario_result" in body):
            return handle_explain(body)
        elif route == "POST /chat" or (not route and "message" in body):
            return handle_chat(body)
        else:
            return reply(404, {"error": f"Unknown route: {route}"})
    except Exception as e:
        traceback.print_exc()
        return reply(500, {"error": f"Agent error: {str(e)}"})
