import os
from pathlib import Path
from dotenv import load_dotenv

_APP_PARENT = Path(__file__).resolve().parents[2]  # /app in Docker, /.../backend locally
BASE_DIR = _APP_PARENT if (_APP_PARENT / "docs").exists() else _APP_PARENT.parent
load_dotenv(BASE_DIR / ".env")

DATA_PATH = BASE_DIR / os.getenv("DATA_PATH", "data/processed/online_retail_cleaned.parquet")
MODEL_PATH = BASE_DIR / os.getenv("MODEL_PATH", "models/revenue_linear_regression.joblib")
METADATA_PATH = BASE_DIR / "models/model_metadata.json"
KB_DIR = BASE_DIR / "docs/knowledge_base"
FAISS_INDEX_PATH = BASE_DIR / os.getenv("FAISS_INDEX_PATH", "backend/app/rag/faiss_index")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY", "")
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]