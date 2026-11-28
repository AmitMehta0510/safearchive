import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import api from "../../config/api";
import Navbar from "../Navbar";
import usePageMeta from "../../hooks/usePageMeta";

const TYPES = ["repositories", "code", "users", "issues"];

const typeLabel = { repositories: "Repositories", code: "Code", users: "Users", issues: "Issues" };

const SearchPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const initialQ = params.get("q") || "";
  const initialType = params.get("type") || "repositories";

  const [query, setQuery] = useState(initialQ);
  const [inputValue, setInputValue] = useState(initialQ);
  const [type, setType] = useState(initialType);
  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  usePageMeta(query ? `Search: ${query}` : "Search", "Search repositories, code, users and issues on SafeArchive");

  const doSearch = useCallback(async (q, t) => {
    if (!q.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/search", { params: { q, type: t, limit: 20 } });
      setResults(res.data.results || []);
      setTotal(res.data.total || 0);
    } catch (err) {
      setError(err.response?.data?.error || "Search failed.");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQ) doSearch(initialQ, initialType);
  }, []); // eslint-disable-line

  const handleSubmit = (e) => {
    e.preventDefault();
    const q = inputValue.trim();
    if (!q) return;
    setQuery(q);
    navigate(`/search?q=${encodeURIComponent(q)}&type=${type}`, { replace: true });
    doSearch(q, type);
  };

  const handleTypeChange = (t) => {
    setType(t);
    if (query) {
      navigate(`/search?q=${encodeURIComponent(query)}&type=${t}`, { replace: true });
      doSearch(query, t);
    }
  };

  const highlightMatch = (text = "", q) => {
    if (!q || !text) return text;
    try {
      const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"));
      return parts.map((p, i) =>
        p.toLowerCase() === q.toLowerCase()
          ? <mark key={i} style={{ background: "#e3b341", color: "#000", borderRadius: "2px", padding: "0 1px" }}>{p}</mark>
          : p
      );
    } catch { return text; }
  };

  return (
    <>
      <Navbar />
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "24px 16px" }}>
        {/* Search bar */}
        <form onSubmit={handleSubmit} style={{ display: "flex", gap: "8px", marginBottom: "24px" }}>
          <input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Search SafeArchive…"
            style={{
              flex: 1, padding: "8px 14px", borderRadius: "6px",
              border: "1px solid #30363d", background: "#0d1117",
              color: "#f0f6fc", fontSize: "1rem", outline: "none",
            }}
            autoFocus
          />
          <button type="submit" className="btn-secondary" style={{ padding: "8px 20px" }}>Search</button>
        </form>

        <div style={{ display: "flex", gap: "24px" }}>
          {/* Type sidebar */}
          <aside style={{ width: "200px", flexShrink: 0 }}>
            {TYPES.map((t) => (
              <button
                key={t}
                onClick={() => handleTypeChange(t)}
                style={{
                  display: "block", width: "100%", textAlign: "left",
                  padding: "8px 12px", borderRadius: "6px", marginBottom: "2px",
                  background: type === t ? "#21262d" : "transparent",
                  border: type === t ? "1px solid #30363d" : "1px solid transparent",
                  color: type === t ? "#f0f6fc" : "#8b949e",
                  cursor: "pointer", fontSize: "0.9rem", fontWeight: type === t ? 600 : 400,
                }}
              >
                {typeLabel[t]}
                {type === t && total > 0 && (
                  <span style={{ float: "right", background: "#30363d", borderRadius: "10px", padding: "0 6px", fontSize: "0.75rem" }}>
                    {total.toLocaleString()}
                  </span>
                )}
              </button>
            ))}
          </aside>

          {/* Results */}
          <main style={{ flex: 1 }}>
            {loading && <p style={{ color: "#8b949e" }}>Searching…</p>}
            {error && <p style={{ color: "#f85149" }}>{error}</p>}
            {!loading && !error && query && results.length === 0 && (
              <p style={{ color: "#8b949e" }}>No results for <strong style={{ color: "#f0f6fc" }}>"{query}"</strong> in {typeLabel[type]}.</p>
            )}

            {!loading && results.map((r, i) => (
              <div key={i} style={{ padding: "16px 0", borderBottom: "1px solid #21262d" }}>

                {/* Repositories */}
                {type === "repositories" && (
                  <>
                    <Link to={`/repo/${r._id}`} style={{ color: "#58a6ff", fontWeight: 600, fontSize: "1rem" }}>
                      {r.owner?.username}/{highlightMatch(r.name, query)}
                    </Link>
                    {r.description && (
                      <p style={{ color: "#8b949e", fontSize: "0.875rem", margin: "4px 0" }}>
                        {highlightMatch(r.description, query)}
                      </p>
                    )}
                    <div style={{ display: "flex", gap: "16px", fontSize: "0.78rem", color: "#8b949e", marginTop: "6px" }}>
                      <span>⭐ {r.starCount ?? 0}</span>
                      <span>🍴 {r.forkCount ?? 0}</span>
                      <span style={{ textTransform: "capitalize" }}>{r.visibility}</span>
                    </div>
                  </>
                )}

                {/* Code */}
                {type === "code" && (
                  <>
                    <Link to={`/repo/${r.repo._id}`} style={{ color: "#58a6ff", fontWeight: 600 }}>
                      {r.repo.owner?.username}/{r.repo.name}
                    </Link>
                    <span style={{ color: "#8b949e", margin: "0 6px" }}>·</span>
                    <span style={{ color: "#c9d1d9", fontSize: "0.85rem" }}>{r.file.path}</span>
                    {r.snippet && (
                      <pre style={{
                        background: "#161b22", border: "1px solid #30363d", borderRadius: "6px",
                        padding: "10px 14px", fontSize: "0.78rem", color: "#c9d1d9",
                        marginTop: "8px", overflow: "auto", maxHeight: "120px",
                        whiteSpace: "pre-wrap", wordBreak: "break-all",
                      }}>
                        {r.snippet}
                      </pre>
                    )}
                  </>
                )}

                {/* Users */}
                {type === "users" && (
                  <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
                    <div style={{
                      width: "40px", height: "40px", borderRadius: "50%",
                      background: "#21262d", display: "flex", alignItems: "center",
                      justifyContent: "center", color: "#8b949e", fontWeight: 700, fontSize: "1.1rem",
                    }}>
                      {r.username?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <span style={{ color: "#58a6ff", fontWeight: 600 }}>{highlightMatch(r.username, query)}</span>
                      {r.bio && <p style={{ color: "#8b949e", fontSize: "0.85rem", margin: "2px 0 0" }}>{r.bio}</p>}
                    </div>
                  </div>
                )}

                {/* Issues */}
                {type === "issues" && (
                  <>
                    <Link to={`/repo/${r.repository?._id}`} style={{ color: "#58a6ff", fontWeight: 600 }}>
                      {r.repository?.name}
                    </Link>
                    <span style={{ color: "#8b949e", margin: "0 6px" }}>·</span>
                    <span style={{ color: "#c9d1d9" }}>{highlightMatch(r.title, query)}</span>
                    <div style={{ display: "flex", gap: "10px", marginTop: "4px", fontSize: "0.78rem" }}>
                      <span style={{
                        padding: "1px 7px", borderRadius: "10px", fontWeight: 600,
                        background: r.status === "open" ? "#238636" : "#8b949e",
                        color: "#fff",
                      }}>{r.status}</span>
                      <span style={{ color: "#8b949e" }}>by {r.author?.username}</span>
                    </div>
                  </>
                )}

              </div>
            ))}
          </main>
        </div>
      </div>
    </>
  );
};

export default SearchPage;
