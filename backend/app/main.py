import io
import json
import joblib
import numpy as np
import pandas as pd
from typing import Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.core.config import ALLOWED_ORIGINS, MODEL_PATH, METADATA_PATH
from app.services import analytics
from app.rag.assistant import answer_question

app = FastAPI(title="StockPulse Lite API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

model = joblib.load(MODEL_PATH) if MODEL_PATH.exists() else None
model_metadata = json.loads(METADATA_PATH.read_text()) if METADATA_PATH.exists() else {}


class PredictionRequest(BaseModel):
    lag1_revenue: float = Field(..., ge=0)
    lag2_revenue: float = Field(..., ge=0)
    lag1_units: float = Field(..., ge=0)
    lag1_orders: float = Field(..., ge=0)
    rolling3_revenue: float = Field(..., ge=0)
    month: int = Field(..., ge=1, le=12)


class RAGRequest(BaseModel):
    question: str = Field(..., min_length=2)


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": model is not None}


@app.get("/api/filters")
def api_filters():
    return analytics.get_filters()


@app.get("/api/kpis")
def api_kpis(
    start_month: Optional[str] = None,
    end_month: Optional[str] = None,
    country: Optional[str] = None,
):
    return analytics.get_kpis(start_month, end_month, country)


@app.get("/api/trends/monthly")
def api_monthly_trends(
    start_month: Optional[str] = None,
    end_month: Optional[str] = None,
    country: Optional[str] = None,
):
    return analytics.get_monthly_trends(start_month, end_month, country)


@app.get("/api/products")
def api_products(
    start_month: Optional[str] = None,
    end_month: Optional[str] = None,
    country: Optional[str] = None,
    search: str = "",
    sort_by: str = "revenue",
    ascending: bool = False,
    limit: int = Query(25, ge=1, le=200),
):
    return analytics.get_products(start_month, end_month, country, search, sort_by, ascending, limit)


@app.get("/api/products/export")
def api_export_products(
    start_month: Optional[str] = None,
    end_month: Optional[str] = None,
    country: Optional[str] = None,
):
    rows = analytics.get_products(start_month, end_month, country, limit=200)
    df = pd.DataFrame(rows)
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=stockpulse_products.csv"},
    )


@app.get("/api/countries")
def api_countries(
    start_month: Optional[str] = None,
    end_month: Optional[str] = None,
    exclude_uk: bool = True,
    limit: int = Query(10, ge=1, le=50),
):
    return analytics.get_country_sales(start_month, end_month, exclude_uk, limit)


@app.get("/api/customers/repeat")
def api_repeat_customers(
    start_month: Optional[str] = None,
    end_month: Optional[str] = None,
    country: Optional[str] = None,
):
    return analytics.get_repeat_customers(start_month, end_month, country)


@app.get("/api/model/metrics")
def api_model_metrics():
    if not model_metadata:
        raise HTTPException(status_code=404, detail="Model metadata not found.")
    return model_metadata


@app.post("/api/predict")
def api_predict(payload: PredictionRequest):
    if model is None:
        raise HTTPException(status_code=503, detail="Model artifact not loaded.")
    month_sin = np.sin(2 * np.pi * payload.month / 12)
    month_cos = np.cos(2 * np.pi * payload.month / 12)
    X = pd.DataFrame([{
        "Lag1_Revenue": payload.lag1_revenue,
        "Lag2_Revenue": payload.lag2_revenue,
        "Lag1_Units": payload.lag1_units,
        "Lag1_Orders": payload.lag1_orders,
        "Rolling3_Revenue": payload.rolling3_revenue,
        "MonthSin": month_sin,
        "MonthCos": month_cos,
    }])
    pred = float(np.clip(model.predict(X)[0], 0, None))
    return {
        "predicted_revenue": round(pred, 2),
        "currency": "GBP",
        "disclaimer": "Estimate based on historical monthly lag patterns and seasonality; not a guaranteed future outcome.",
    }


@app.post("/api/rag/ask")
def api_rag_ask(payload: RAGRequest):
    return answer_question(payload.question)