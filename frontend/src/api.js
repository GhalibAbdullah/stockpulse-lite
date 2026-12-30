const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/$/, ""); // Remove trailing slash if present

function buildQuery(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "" && v !== "All") {
      query.append(k, v);
    }
  });
  const str = query.toString();
  return str ? `?${str}` : "";
}

async function fetchJSON(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    throw new Error(`API error (${res.status}): ${await res.text()}`);
  }
  return res.json();
}

export const api = {
  getFilters: () => fetchJSON(`${API_BASE}/api/filters`),
  getKpis: (params) => fetchJSON(`${API_BASE}/api/kpis${buildQuery(params)}`),
  getMonthlyTrends: (params) =>
    fetchJSON(`${API_BASE}/api/trends/monthly${buildQuery(params)}`),
  getProducts: (params) =>
    fetchJSON(`${API_BASE}/api/products${buildQuery(params)}`),
  exportProductsUrl: (params) =>
    `${API_BASE}/api/products/export${buildQuery(params)}`,
  getCountries: (params) =>
    fetchJSON(`${API_BASE}/api/countries${buildQuery(params)}`),
  getRepeatCustomers: (params) =>
    fetchJSON(`${API_BASE}/api/customers/repeat${buildQuery(params)}`),
  getModelMetrics: () => fetchJSON(`${API_BASE}/api/model/metrics`),
  predictRevenue: (payload) =>
    fetchJSON(`${API_BASE}/api/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  askAssistant: (question) =>
    fetchJSON(`${API_BASE}/api/rag/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    }),
};