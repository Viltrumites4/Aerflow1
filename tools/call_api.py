"""Usage:  python tools/call_api.py places | snapshot | scenario | chat "your sentence" """
import json
import sys
import urllib.error
import urllib.request

import settings


def call(method, path, body=None):
    req = urllib.request.Request(
        settings.API_URL + path, method=method,
        headers={"content-type": "application/json", "x-api-token": settings.API_TOKEN},
        data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        return {"HTTP_ERROR": e.code, "body": e.read().decode()}


cmd = sys.argv[1] if len(sys.argv) > 1 else "places"
if cmd == "places":
    print(json.dumps(call("GET", "/places"), indent=2))
elif cmd == "snapshot":
    s = call("GET", "/snapshot")
    print({k: v for k, v in s.items() if k != "segments"}, "| road pieces:", len(s.get("segments", [])))
elif cmd == "scenario":
    r = call("POST", "/scenario", {"close": ["Main road - point 2"],
                                   "divert_to": ["Trunk road - point 1"], "share": 1.0})
    r.get("grid") and r.pop("grid")
    print(json.dumps(r, indent=2))
elif cmd == "chat":
    r = call("POST", "/chat", {"message": " ".join(sys.argv[2:])})
    print(r.get("reply") or r)
