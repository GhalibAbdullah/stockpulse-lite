import threading
import pandas as pd
from typing import Optional
from app.core.config import DATA_PATH

_df_cache: Optional[pd.DataFrame] = None
_df_lock = threading.Lock()

REQUIRED_COLUMNS = [
    "YearMonth",
    "Country",
    "Revenue",
    "Invoice",
    "Quantity",
    "HasCustomerID",
    "CustomerID_str",
    "StockCode",
    "Description",
    "Price",
]


def get_df() -> pd.DataFrame:
    global _df_cache
    if _df_cache is None:
        with _df_lock:
            if _df_cache is None:
                df = pd.read_parquet(DATA_PATH, columns=REQUIRED_COLUMNS)
                for col in ["YearMonth", "Country", "StockCode", "Description", "CustomerID_str", "Invoice"]:
                    if col in df.columns:
                        df[col] = df[col].astype("category")
                df["Revenue"] = df["Revenue"].astype("float32")
                df["Price"] = df["Price"].astype("float32")
                df["Quantity"] = df["Quantity"].astype("int32")
                _df_cache = df
    return _df_cache


def filter_df(
    start_month: Optional[str] = None,
    end_month: Optional[str] = None,
    country: Optional[str] = None,
) -> pd.DataFrame:
    df = get_df()
    if start_month:
        df = df[df["YearMonth"] >= start_month]
    if end_month:
        df = df[df["YearMonth"] <= end_month]
    if country and country != "All":
        df = df[df["Country"] == country]
    return df


def get_filters() -> dict:
    df = get_df()
    return {
        "months": sorted(df["YearMonth"].unique().tolist()),
        "countries": ["All"] + sorted(df["Country"].unique().tolist()),
    }


def get_kpis(start_month=None, end_month=None, country=None) -> dict:
    df = filter_df(start_month, end_month, country)
    total_revenue = float(df["Revenue"].sum())
    total_orders = int(df["Invoice"].nunique())
    total_units = int(df["Quantity"].sum())
    aov = float(total_revenue / total_orders) if total_orders > 0 else 0.0
    active_customers = int(df.loc[df["HasCustomerID"], "CustomerID_str"].nunique())
    return {
        "total_revenue": round(total_revenue, 2),
        "total_orders": total_orders,
        "total_units": total_units,
        "aov": round(aov, 2),
        "active_customers": active_customers,
        "rows": int(len(df)),
    }


def get_monthly_trends(start_month=None, end_month=None, country=None) -> list[dict]:
    df = filter_df(start_month, end_month, country)
    monthly = (
        df.groupby("YearMonth", as_index=False)
        .agg(revenue=("Revenue", "sum"), orders=("Invoice", "nunique"), units=("Quantity", "sum"))
        .sort_values("YearMonth")
    )
    monthly["aov"] = (monthly["revenue"] / monthly["orders"].replace(0, 1)).round(2)
    monthly["revenue"] = monthly["revenue"].round(2)
    return monthly.to_dict(orient="records")


def get_products(
    start_month=None,
    end_month=None,
    country=None,
    search: str = "",
    sort_by: str = "revenue",
    ascending: bool = False,
    limit: int = 25,
) -> list[dict]:
    df = filter_df(start_month, end_month, country)
    prod = (
        df.groupby(["StockCode", "Description"], as_index=False)
        .agg(
            revenue=("Revenue", "sum"),
            units=("Quantity", "sum"),
            orders=("Invoice", "nunique"),
            avg_price=("Price", "mean"),
        )
    )
    if search:
        q = search.strip().lower()
        prod = prod[
            prod["Description"].str.lower().str.contains(q, na=False)
            | prod["StockCode"].str.lower().str.contains(q, na=False)
        ]
    valid_sort = {"revenue", "units", "orders", "avg_price"}
    col = sort_by if sort_by in valid_sort else "revenue"
    prod = prod.sort_values(col, ascending=ascending).head(limit)
    prod["revenue"] = prod["revenue"].round(2)
    prod["avg_price"] = prod["avg_price"].round(2)
    return prod.to_dict(orient="records")


def get_country_sales(start_month=None, end_month=None, exclude_uk: bool = True, limit: int = 10) -> list[dict]:
    df = filter_df(start_month, end_month)
    if exclude_uk:
        df = df[df["Country"] != "United Kingdom"]
    c = (
        df.groupby("Country", as_index=False)
        .agg(revenue=("Revenue", "sum"), orders=("Invoice", "nunique"))
        .sort_values("revenue", ascending=False)
        .head(limit)
    )
    c["revenue"] = c["revenue"].round(2)
    return c.to_dict(orient="records")


def get_repeat_customers(start_month=None, end_month=None, country=None) -> list[dict]:
    df = filter_df(start_month, end_month, country)
    cols = ["CustomerID_str", "Invoice", "Revenue"]
    df_id = df.loc[df["HasCustomerID"], cols]
    if df_id.empty:
        return []

    cust = df_id.groupby("CustomerID_str", observed=True).agg(
        orders=("Invoice", "nunique"),
        spend=("Revenue", "sum"),
    )
    one_time_mask = cust["orders"] == 1
    results = []
    for label, mask in [
        ("One-Time Buyer", one_time_mask),
        ("Repeat Buyer (2+ Orders)", ~one_time_mask),
    ]:
        sub = cust.loc[mask]
        if not sub.empty:
            results.append({
                "segment": label,
                "customers": int(len(sub)),
                "revenue": round(float(sub["spend"].sum()), 2),
            })
    return results