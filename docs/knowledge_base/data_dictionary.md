# StockPulse Lite — Data Dictionary & Cleaning Rules

- **Source Dataset:** Online Retail II (UCI / Kaggle), covering Dec 1, 2009 to Dec 9, 2011.
- **Raw Records:** 1,067,371 rows across 8 columns (`Invoice`, `StockCode`, `Description`, `Quantity`, `InvoiceDate`, `Price`, `Customer ID`, `Country`).
- **Cleaned Records:** 1,003,424 rows (removed 63,947 rows / 5.99%).
- **Cleaning Rules Applied:**
  1. Dropped exact duplicate rows.
  2. Removed cancelled invoices (Invoice numbers starting with `C`).
  3. Removed non-positive quantities (`Quantity <= 0`) and prices (`Price <= 0`).
  4. Removed missing/blank product descriptions.
  5. Excluded non-product fee codes (`POST`, `D`, `DOT`, `M`, `BANK CHARGES`, `CRUK`, `PADS`, `C2`, `ADJUST`, `ADJUST2`, `TEST001`, `TEST002`).
- **Guest Checkouts:** 77.39% of cleaned transactions include a `Customer ID`. Rows without a `Customer ID` are retained for overall revenue totals and excluded only from repeat-customer segmentation.
- **Important Limitation:** The dataset does NOT include unit cost, COGS, stock-on-hand, or profit margin fields. StockPulse Lite reports **Revenue** (Quantity × Price), never profit.
- **Partial Month:** December 2011 only contains data through December 9, 2011, so it is excluded from ML model training.