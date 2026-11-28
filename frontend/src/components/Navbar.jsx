import React, { useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import NotificationCenter from "./NotificationCenter";
import "./navbar.css";

const Navbar = () => {
  const navigate = useNavigate();
  const [searchQ, setSearchQ] = useState("");

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchQ.trim();
    if (!q) return;
    navigate(`/search?q=${encodeURIComponent(q)}&type=repositories`);
    setSearchQ("");
  };

  return (
    <header className="navbar" role="banner">
      <div className="navbar-inner">
        {/* Brand */}
        <Link to="/" className="navbar-brand" aria-label="SafeArchive Home">
          <img
            src="/logo.png"
            alt="SafeArchive logo"
            style={{ width: "28px", height: "28px", borderRadius: "6px", objectFit: "cover" }}
          />
          <span>SafeArchive</span>
        </Link>

        {/* Search bar */}
        <form onSubmit={handleSearch} style={{ flex: 1, maxWidth: "360px", margin: "0 16px" }}>
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search or jump to…"
            style={{
              width: "100%", padding: "5px 12px", borderRadius: "6px",
              border: "1px solid #30363d", background: "#0d1117",
              color: "#f0f6fc", fontSize: "0.875rem", outline: "none", boxSizing: "border-box",
            }}
          />
        </form>

        {/* Right-side actions */}
        <nav className="navbar-actions" aria-label="Main navigation">
          <NotificationCenter />

          <div className="navbar-divider" aria-hidden="true" />

          <Link to="/repo/create" className="navbar-cta" id="navbar-new-repo">
            <span aria-hidden="true">+</span>
            <span>New</span>
          </Link>

          <NavLink
            to="/profile"
            id="navbar-profile-link"
            className={({ isActive }) =>
              isActive ? "navbar-link active" : "navbar-link"
            }
          >
            Profile
          </NavLink>
        </nav>
      </div>
    </header>
  );
};

export default Navbar;

