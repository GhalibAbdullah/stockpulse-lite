import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  LayoutDashboard,
  Table2,
  TrendingUp,
  MessageSquare,
  Info,
  Download,
  Send,
  PoundSterling,
  ShoppingCart,
  Package,
  Users,
} from "lucide-react";
import { api } from "./api";

const fmtGBP = (val) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(val ?? 0);

const fmtNum = (val) => new Intl.NumberFormat("en-GB").format(val ?? 0);

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "products", label: "Explore Data", icon: Table2 },
  { id: "forecast", label: "Forecasts", icon: TrendingUp },
  { id: "assistant", label: "AI Assistant", icon: MessageSquare },
  { id: "about", label: "About", icon: Info },
];

export default function App() {
  const [tab, setTab] = useState("overview");
  const [filters, setFilters] = useState({ months: [], countries: ["All"] });
  const [startMonth, setStartMonth] = useState("");
  const [endMonth, setEndMonth] = useState("");
  const [country, setCountry] = useState("All");
  const [error, setError] = useState("");

  // Overview state
  const [kpis, setKpis] = useState(null);
  const [trends, setTrends] = useState([]);
  const [countriesData, setCountriesData] = useState([]);
  const [repeatData, setRepeatData] = useState([]);

  // Products state
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("revenue");

  // Forecast state
  const [metrics, setMetrics] = useState(null);
  const [predInput, setPredInput] = useState({
    lag1_revenue: 1200,
    lag2_revenue: 1000,
    lag1_units: 300,
    lag1_orders: 25,
    rolling3_revenue: 1100,
    month: 11,
  });
  const [predResult, setPredResult] = useState(null);
  const [predLoading, setPredLoading] = useState(false);

  // RAG chat state
  const [question, setQuestion] = useState("");
  const [chat, setChat] = useState([
    {
      role: "assistant",
      text: "Ask me anything about StockPulse Lite's data cleaning rules, KPI definitions, or inventory planning guidelines.",
      sources: [],
    },
  ]);
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    api
      .getFilters()
      .then((data) => {
        setFilters(data);
        if (data.months.length) {
          setStartMonth(data.months[0]);
          setEndMonth(data.months[data.months.length - 1]);
        }
      })
      .catch((err) => setError(err.message));

    api.getModelMetrics().then(setMetrics).catch(() => {});
  }, []);

  useEffect(() => {
    if (!startMonth || !endMonth) return;
    const params = { start_month: startMonth, end_month: endMonth, country };
    setError("");
    Promise.all([
      api.getKpis(params),
      api.getMonthlyTrends(params),
      api.getCountries({ start_month: startMonth, end_month: endMonth, exclude_uk: true, limit: 8 }),
      api.getRepeatCustomers(params),
    ])
      .then(([k, t, c, r]) => {
        setKpis(k);
        setTrends(t);
        setCountriesData(c);
        setRepeatData(r);
      })
      .catch((err) => setError(err.message));
  }, [startMonth, endMonth, country]);

  useEffect(() => {
    if (tab !== "products" || !startMonth || !endMonth) return;
    const timer = setTimeout(() => {
      api
        .getProducts({
          start_month: startMonth,
          end_month: endMonth,
          country,
          search,
          sort_by: sortBy,
          limit: 50,
        })
        .then(setProducts)
        .catch((err) => setError(err.message));
    }, 200);
    return () => clearTimeout(timer);
  }, [tab, startMonth, endMonth, country, search, sortBy]);

  async function handlePredict(e) {
    e.preventDefault();
    setPredLoading(true);
    setError("");
    try {
      const res = await api.predictRevenue({
        lag1_revenue: Number(predInput.lag1_revenue),
        lag2_revenue: Number(predInput.lag2_revenue),
        lag1_units: Number(predInput.lag1_units),
        lag1_orders: Number(predInput.lag1_orders),
        rolling3_revenue: Number(predInput.rolling3_revenue),
        month: Number(predInput.month),
      });
      setPredResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setPredLoading(false);
    }
  }

  async function handleAsk(e) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setChat((prev) => [...prev, { role: "user", text: q }]);
    setQuestion("");
    setChatLoading(true);
    try {
      const res = await api.askAssistant(q);
      setChat((prev) => [
        ...prev,
        { role: "assistant", text: res.answer, sources: res.sources || [] },
      ]);
    } catch (err) {
      setChat((prev) => [
        ...prev,
        { role: "assistant", text: `Error: ${err.message}`, sources: [] },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  const showFilters = tab === "overview" || tab === "products";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <TrendingUp size={20} />
          </div>
          <div>
            <h1>StockPulse Lite</h1>
            <span>Retail Sales Intelligence</span>
          </div>
        </div>

        <nav className="nav">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-btn ${tab === id ? "active" : ""}`}
              onClick={() => setTab(id)}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <strong>Dataset:</strong> Online Retail II
          <br />
          Dec 2009 – Dec 2011 (~1M rows)
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <h2>{NAV_ITEMS.find((n) => n.id === tab)?.label}</h2>
            <p>
              {tab === "overview" && "Revenue, order volume, and customer retention snapshot."}
              {tab === "products" && "Search, sort, and export product-level sales performance."}
              {tab === "forecast" && "Chronological Linear Regression metrics and monthly revenue estimator."}
              {tab === "assistant" && "Grounded Q&A over data dictionary and retail KPI docs (Gemini + FAISS)."}
              {tab === "about" && "Architecture, modeling methodology, and dataset limitations."}
            </p>
          </div>

          {showFilters && (
            <div className="filters">
              <select value={startMonth} onChange={(e) => setStartMonth(e.target.value)}>
                {filters.months.map((m) => (
                  <option key={m} value={m}>
                    From {m}
                  </option>
                ))}
              </select>
              <select value={endMonth} onChange={(e) => setEndMonth(e.target.value)}>
                {filters.months.map((m) => (
                  <option key={m} value={m}>
                    To {m}
                  </option>
                ))}
              </select>
              <select value={country} onChange={(e) => setCountry(e.target.value)}>
                {filters.countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {error && <div className="error-banner">{error}</div>}

        {/* OVERVIEW */}
        {tab === "overview" && (
          <>
            <div className="kpi-grid">
              <div className="card">
                <div className="kpi-label">
                  Total Revenue <PoundSterling size={16} />
                </div>
                <div className="kpi-value">{kpis ? fmtGBP(kpis.total_revenue) : "—"}</div>
              </div>
              <div className="card">
                <div className="kpi-label">
                  Completed Orders <ShoppingCart size={16} />
                </div>
                <div className="kpi-value">{kpis ? fmtNum(kpis.total_orders) : "—"}</div>
              </div>
              <div className="card">
                <div className="kpi-label">
                  Average Order Value <Package size={16} />
                </div>
                <div className="kpi-value">{kpis ? fmtGBP(kpis.aov) : "—"}</div>
              </div>
              <div className="card">
                <div className="kpi-label">
                  Active Customers <Users size={16} />
                </div>
                <div className="kpi-value">{kpis ? fmtNum(kpis.active_customers) : "—"}</div>
              </div>
            </div>

            <div className="chart-grid">
              <div className="card">
                <h3>Monthly Revenue Trend (£)</h3>
                <p className="card-subtitle">Dec 2011 is a partial month (through Dec 9).</p>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="YearMonth" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `£${Math.round(v / 1000)}k`} />
                    <Tooltip formatter={(v) => fmtGBP(v)} />
                    <Line type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="card">
                <h3>Monthly Completed Orders</h3>
                <p className="card-subtitle">Unique completed invoice count per month.</p>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="YearMonth" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => fmtNum(v)} />
                    <Bar dataKey="orders" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="card">
                <h3>Top International Markets (Excl. UK)</h3>
                <p className="card-subtitle">Revenue across top non-UK countries.</p>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={countriesData} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `£${Math.round(v / 1000)}k`} />
                    <YAxis type="category" dataKey="Country" width={95} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => fmtGBP(v)} />
                    <Bar dataKey="revenue" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="card">
                <h3>One-Time vs. Repeat Buyers (Revenue)</h3>
                <p className="card-subtitle">Identified customers only (with Customer ID).</p>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={repeatData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="segment" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `£${(v / 1e6).toFixed(1)}M`} />
                    <Tooltip formatter={(v) => fmtGBP(v)} />
                    <Bar dataKey="revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )}

        {/* PRODUCTS */}
        {tab === "products" && (
          <div className="card">
            <div className="table-controls">
              <div className="filters">
                <input
                  type="text"
                  placeholder="Search SKU or description..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ minWidth: 240 }}
                />
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                  <option value="revenue">Sort by Revenue</option>
                  <option value="units">Sort by Units</option>
                  <option value="orders">Sort by Orders</option>
                  <option value="avg_price">Sort by Avg Price</option>
                </select>
              </div>
              <a
                className="btn btn-secondary"
                href={api.exportProductsUrl({ start_month: startMonth, end_month: endMonth, country })}
              >
                <Download size={16} /> Export CSV
              </a>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Stock Code</th>
                    <th>Description</th>
                    <th className="num">Revenue</th>
                    <th className="num">Units</th>
                    <th className="num">Orders</th>
                    <th className="num">Avg Price</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={`${p.StockCode}-${p.Description}`}>
                      <td><code>{p.StockCode}</code></td>
                      <td>{p.Description}</td>
                      <td className="num">{fmtGBP(p.revenue)}</td>
                      <td className="num">{fmtNum(p.units)}</td>
                      <td className="num">{fmtNum(p.orders)}</td>
                      <td className="num">{fmtGBP(p.avg_price)}</td>
                    </tr>
                  ))}
                  {products.length === 0 && (
                    <tr>
                      <td colSpan={6} className="muted" style={{ textAlign: "center", padding: 24 }}>
                        No products match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* FORECASTS */}
        {tab === "forecast" && (
          <>
            {metrics && (
              <div className="kpi-grid">
                <div className="card">
                  <div className="kpi-label">Linear Regression MAE</div>
                  <div className="kpi-value">{fmtGBP(metrics.model_metrics.MAE)}</div>
                  <div className="muted">Baseline: {fmtGBP(metrics.baseline_metrics.MAE)}</div>
                </div>
                <div className="card">
                  <div className="kpi-label">Linear Regression RMSE</div>
                  <div className="kpi-value">{fmtGBP(metrics.model_metrics.RMSE)}</div>
                  <div className="muted">Baseline: {fmtGBP(metrics.baseline_metrics.RMSE)}</div>
                </div>
                <div className="card">
                  <div className="kpi-label">R² Score (Test Set)</div>
                  <div className="kpi-value">{metrics.model_metrics.R2}</div>
                  <div className="muted">Baseline: {metrics.baseline_metrics.R2}</div>
                </div>
                <div className="card">
                  <div className="kpi-label">Test Window</div>
                  <div className="kpi-value" style={{ fontSize: "1.1rem" }}>
                    {metrics.test_period}
                  </div>
                  <div className="muted">{fmtNum(metrics.test_rows)} rows</div>
                </div>
              </div>
            )}

            <div className="card">
              <h3>Estimate Next Month's Product Revenue</h3>
              <p className="card-subtitle">
                Enter historical monthly lag values to run the trained Linear Regression pipeline.
              </p>
              <form onSubmit={handlePredict}>
                <div className="form-grid">
                  {[
                    ["lag1_revenue", "Last Month Revenue (£)"],
                    ["lag2_revenue", "2 Months Ago Revenue (£)"],
                    ["lag1_units", "Last Month Units"],
                    ["lag1_orders", "Last Month Orders"],
                    ["rolling3_revenue", "3-Mo Rolling Avg Revenue (£)"],
                    ["month", "Target Month (1–12)"],
                  ].map(([key, label]) => (
                    <div className="field" key={key}>
                      <label>{label}</label>
                      <input
                        type="number"
                        step="any"
                        min={key === "month" ? 1 : 0}
                        max={key === "month" ? 12 : undefined}
                        value={predInput[key]}
                        onChange={(e) =>
                          setPredInput((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        required
                      />
                    </div>
                  ))}
                </div>
                <button type="submit" className="btn" disabled={predLoading}>
                  {predLoading ? "Predicting..." : "Predict Revenue"}
                </button>
              </form>

              {predResult && (
                <div className="result-box">
                  <div className="muted">Predicted Monthly Revenue</div>
                  <div className="big">{fmtGBP(predResult.predicted_revenue)}</div>
                  <p className="muted" style={{ marginTop: 6 }}>{predResult.disclaimer}</p>
                </div>
              )}
            </div>
          </>
        )}

        {/* AI ASSISTANT */}
        {tab === "assistant" && (
          <div className="card">
            <h3>Knowledge Base Assistant</h3>
            <p className="card-subtitle">
              Grounded with FAISS retrieval over <code>docs/knowledge_base/</code>.
            </p>
            <div className="chat-messages">
              {chat.map((m, i) => (
                <div key={i} className={`msg ${m.role}`}>
                  <div>{m.text}</div>
                  {m.sources && m.sources.length > 0 && (
                    <div className="sources">
                      <strong>Sources:</strong>
                      <br />
                      {m.sources.map((s, idx) => (
                        <span className="source-pill" key={idx}>
                          {s.source}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {chatLoading && <div className="msg assistant muted">Thinking...</div>}
            </div>

            <form className="chat-form" onSubmit={handleAsk}>
              <input
                type="text"
                placeholder="e.g., Why is profit not shown in StockPulse Lite?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={chatLoading}
              />
              <button type="submit" className="btn" disabled={chatLoading || !question.trim()}>
                <Send size={16} /> Ask
              </button>
            </form>
          </div>
        )}

        {/* ABOUT */}
        {tab === "about" && (
          <div className="card">
            <h3>About StockPulse Lite</h3>
            <p style={{ marginTop: 10, marginBottom: 14 }}>
              Full-stack retail analytics dashboard built with <span className="badge">React + Recharts</span>,{" "}
              <span className="badge">FastAPI</span>, <span className="badge">Scikit-learn</span>, and{" "}
              <span className="badge">LangChain + FAISS + Gemini</span>.
            </p>
            <ul style={{ paddingLeft: 20, lineHeight: 1.8 }}>
              <li><strong>Data:</strong> Online Retail II (cleaned from 1,067,371 to 1,003,424 rows).</li>
              <li><strong>Forecasting:</strong> Chronological Linear Regression trained on prior monthly lags and cyclic seasonality (excluding partial month 2011-12).</li>
              <li><strong>Limitations:</strong> Dataset contains no unit cost, COGS, or profit margin fields, so all financial figures represent completed sales revenue (Quantity × Price).</li>
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}