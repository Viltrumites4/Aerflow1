import os
from pathlib import Path

# Paths pointing to the environment files
BASE_DIR = Path(__file__).resolve().parent.parent
ROOT_ENV_FILE = BASE_DIR / ".env"
FRONTEND_ENV_FILE = BASE_DIR / "frontend" / ".env.local"


def _read_env_file(path: Path) -> dict:
    """Parses key=value lines from a .env file without external dependencies."""
    data = {}
    if not path.is_file():
        return data
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if "=" in line:
                k, v = line.split("=", 1)
                data[k.strip()] = v.strip().strip("'\"")
    return data


_root_env = _read_env_file(ROOT_ENV_FILE)
_frontend_env = _read_env_file(FRONTEND_ENV_FILE)


def get_setting(key: str, fallback_keys: tuple = (), default: str = "") -> str:
    """Resolves setting in order: os.environ -> root .env -> frontend .env.local -> default."""
    candidates = (key,) + fallback_keys
    for k in candidates:
        if k in os.environ and os.environ[k]:
            return os.environ[k]
        if k in _root_env and _root_env[k]:
            return _root_env[k]
        if k in _frontend_env and _frontend_env[k]:
            return _frontend_env[k]
    return default


REGION = get_setting("AWS_REGION", ("REGION",), "us-east-1")
API_URL = get_setting("API_URL", ("VITE_API_URL",), "")
API_TOKEN = get_setting("ApiToken", ("API_TOKEN", "VITE_API_TOKEN"), "")
BUCKET = get_setting("BUCKET", ("SnapshotBucket",), "plume-twin-snapshotbucket-ura5g9ig0ozf")
OPENAQ_KEY = get_setting("OPENAQ_KEY", ("OpenAQKey",), "")

_center_lat = float(get_setting("CENTER_LAT", default="19.2322"))
_center_lon = float(get_setting("CENTER_LON", default="72.9761"))
CENTER = (_center_lat, _center_lon)

