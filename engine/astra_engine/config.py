from pathlib import Path

ENGINE = Path(__file__).resolve().parents[1]
REPO = ENGINE.parent
MODELS = ENGINE / "models"
STATE = ENGINE / "state"
PUBLIC = REPO / "frontend" / "public"
LEDGER = PUBLIC / "ledger"
SITE_DATA = PUBLIC / "data"

SCHEMA = 1
ASTEROID_HORIZON_DAYS = 30
ASTEROID_ROUND_EVERY_DAYS = 7
