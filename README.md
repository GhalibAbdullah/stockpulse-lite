# StockPulse Lite — Retail Sales Intelligence Dashboard

A full-stack retail analytics platform built on the **Online Retail II** dataset (Dec 2009 – Dec 2011). Combines interactive sales analytics, chronological ML revenue forecasting, and a grounded RAG assistant powered by Google Gemini and FAISS.

## Key Features
- **Interactive Overview:** KPI cards (Total Revenue, Completed Orders, AOV, Active Customers), monthly revenue & order trends, top international markets, and repeat vs. one-time buyer breakdown with date/country filters.
- **Product Explorer:** Searchable, sortable SKU-level table with one-click CSV export.
- **ML Revenue Forecasting:** Chronological Linear Regression pipeline (`Lag1_Revenue`, `Lag2_Revenue`, `Rolling3_Revenue`, cyclic month encoding) evaluated against a naive baseline.
- **Grounded AI Assistant (RAG):** Answers questions about data cleaning rules, KPI definitions, and inventory guidelines using FAISS vector search + Gemini with inline source citations.

## Tech Stack
- **Frontend:** React 19, Vite, Recharts, Lucide Icons
- **Backend:** FastAPI, Pandas, PyArrow, Scikit-learn, Joblib
- **AI / RAG:** LangChain, Google Gemini (`gemini-3.5-flash-lite`, `models/gemini-embedding-001`), FAISS
- **Infrastructure:** Docker Compose, `.env` configuration

## Quick Start (Local)

### 1. Environment Variables
Create a `.env` file in the root directory:
```env
GOOGLE_API_KEY=your_gemini_api_key
DATA_PATH=data/processed/online_retail_cleaned.parquet
MODEL_PATH=models/revenue_linear_regression.joblib
FAISS_INDEX_PATH=backend/app/rag/faiss_index
ALLOWED_ORIGINS=http://localhost:5173