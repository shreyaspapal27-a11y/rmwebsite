import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BASE_DIR)

DB_URL = os.environ.get("DB_URL", f"sqlite:///{os.path.join(PROJECT_ROOT, 'data', 'prices.db')}")
MODEL_DIR = os.path.join(PROJECT_ROOT, "models")
DATA_DIR = os.path.join(PROJECT_ROOT, "data")

API_PREFIX = "/api"

DEFAULT_PREDICT_DAYS = 14
MAX_PREDICT_DAYS = 30
DEFAULT_HISTORY_DAYS = 180

AGMARKNET_CSV_URLS = [
    "https://data.gov.in/sites/default/files/PMFBY_cropwise_prices_sample.csv"
]

os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(MODEL_DIR, exist_ok=True)
