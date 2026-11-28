import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import api from "../../config/api";
import Navbar from "../Navbar";
import usePageMeta from "../../hooks/usePageMeta";

const OrgPage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("repositories");

  // Create org form state
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", slug: "", description: "" });
  const [creating, setCreating] = useState(false);

  usePageMeta(org ? org.name : "Organization", "");

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    api.get(`/orgs/${slug}`)
      .then((r) => setOrg(r.data))
      .catch(() => setError("Organization not found."))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await api.post("/orgs", form);
      navigate(`/org/${res.data.org.slug}`);
    } catch (err) {
      alert(err.response?.data?.error || "Failed to create organization.");
    } finally {
      setCreating(false);
    }
  };

  if (!slug) {
    return (
      <>
        <Navbar />
        <div style={{ maxWidth: "800px", margin: "40px auto", padding: "0 16px" }}>
          <h1 style={{ color: "#f0f6fc" }}>Organizations</h1>
          <button className="btn-secondary" onClick={() => setShowCreate(!showCreate)} style={{ marginBottom: "24px" }}>
            + New Organization
          </button>
          {showCreate && (
            <form onSubmit={handleCreate} style={{ background: "#161b22", border: "1px solid #30363d", borderRadius: "8px", padding: "24px", marginBottom: "24px" }}>
              <h3 style={{ color: "#f0f6fc", marginTop: 0 }}>Create Organization</h3>
              {["name", "slug", "description"].map((field) => (
                <div key={field} style={{ marginBottom: "12px" }}>
                  <label style={{ display: "block", color: "#c9d1d9", fontSize: "0.875rem", marginBottom: "4px", textTransform: "capitalize" }}>{field}</label>
                  <input
                    value={form[field]}
                    onChange={(e) => setForm((p) => ({ ...p, [field]: e.target.value }))}
                    required={field !== "description"}
                    style={{ width: "100%", padding: "8px 12px", background: "#0d1117", border: "1px solid #30363d", borderRadius: "6px", color: "#f0f6fc", boxSizing: "border-box" }}
                  />
                </div>
              ))}
              <button type="submit" disabled={creating} className="btn-secondary">
                {creating ? "Creating…" : "Create Organization"}
              </button>
            </form>
          )}
        </div>
      </>
    );
  }

  if (loading) return <><Navbar /><p style={{ color: "#8b949e", padding: "40px" }}>Loading…</p></>;
  if (error) return <><Navbar /><p style={{ color: "#f85149", padding: "40px" }}>{error}</p></>;
  if (!org) return null;

  const tabs = ["repositories", "teams", "members"];

  return (
    <>
      <Navbar />
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "24px 16px" }}>
        {/* Org Header */}
        <div style={{ display: "flex", gap: "24px", alignItems: "flex-start", marginBottom: "32px" }}>
          <div style={{
            width: "80px", height: "80px", borderRadius: "12px", background: "#21262d",
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "#58a6ff", fontSize: "2rem", fontWeight: 700, flexShrink: 0,
          }}>
            {org.name?.[0]?.toUpperCase()}
          </div>
          <div>
            <h1 style={{ color: "#f0f6fc", margin: "0 0 4px" }}>{org.name}</h1>
            <span style={{ color: "#8b949e", fontSize: "0.9rem" }}>@{org.slug}</span>
            {org.description && <p style={{ color: "#c9d1d9", margin: "8px 0 0" }}>{org.description}</p>}
            <div style={{ display: "flex", gap: "16px", marginTop: "10px", fontSize: "0.8rem", color: "#8b949e" }}>
              <span>👥 {org.members?.length ?? 0} members</span>
              <span>📦 {org.repositories?.length ?? 0} repositories</span>
              <span>👥 {org.teams?.length ?? 0} teams</span>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: "0", borderBottom: "1px solid #30363d", marginBottom: "24px" }}>
          {tabs.map((t) => (
            <button key={t} onClick={() => setActiveTab(t)} style={{
              padding: "8px 16px", background: "none", border: "none",
              borderBottom: activeTab === t ? "2px solid #f78166" : "2px solid transparent",
              color: activeTab === t ? "#f0f6fc" : "#8b949e", cursor: "pointer",
              textTransform: "capitalize", fontSize: "0.9rem", fontWeight: activeTab === t ? 600 : 400,
            }}>{t}</button>
          ))}
        </div>

        {/* Repositories Tab */}
        {activeTab === "repositories" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "16px" }}>
            {(org.repositories || []).length === 0 && <p style={{ color: "#8b949e" }}>No repositories yet.</p>}
            {(org.repositories || []).map((repo) => (
              <div key={repo._id} style={{ background: "#161b22", border: "1px solid #30363d", borderRadius: "8px", padding: "16px" }}>
                <Link to={`/repo/${repo._id}`} style={{ color: "#58a6ff", fontWeight: 600 }}>{repo.name}</Link>
                {repo.description && <p style={{ color: "#8b949e", fontSize: "0.85rem", margin: "6px 0 0" }}>{repo.description}</p>}
                <div style={{ marginTop: "8px", fontSize: "0.78rem", color: "#8b949e" }}>
                  <span>⭐ {repo.starCount ?? 0}</span>
                  <span style={{ marginLeft: "12px" }}>🍴 {repo.forkCount ?? 0}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Teams Tab */}
        {activeTab === "teams" && (
          <div>
            {(org.teams || []).length === 0 && <p style={{ color: "#8b949e" }}>No teams yet.</p>}
            {(org.teams || []).map((team) => (
              <div key={team._id} style={{ background: "#161b22", border: "1px solid #30363d", borderRadius: "8px", padding: "16px", marginBottom: "12px" }}>
                <span style={{ color: "#f0f6fc", fontWeight: 600 }}>{team.name}</span>
                {team.description && <span style={{ color: "#8b949e", marginLeft: "10px", fontSize: "0.85rem" }}>{team.description}</span>}
                <span style={{ marginLeft: "10px", fontSize: "0.75rem", color: "#8b949e", background: "#21262d", padding: "1px 7px", borderRadius: "10px" }}>{team.privacy}</span>
              </div>
            ))}
          </div>
        )}

        {/* Members Tab */}
        {activeTab === "members" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "12px" }}>
            {(org.members || []).map((m) => (
              <div key={m.user?._id} style={{ background: "#161b22", border: "1px solid #30363d", borderRadius: "8px", padding: "14px", display: "flex", gap: "12px", alignItems: "center" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#21262d", display: "flex", alignItems: "center", justifyContent: "center", color: "#8b949e", fontWeight: 700 }}>
                  {m.user?.username?.[0]?.toUpperCase()}
                </div>
                <div>
                  <div style={{ color: "#f0f6fc", fontSize: "0.9rem" }}>{m.user?.username}</div>
                  <div style={{ color: "#8b949e", fontSize: "0.75rem", textTransform: "capitalize" }}>{m.role}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default OrgPage;
