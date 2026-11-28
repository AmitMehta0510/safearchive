import React, { useState } from "react";
import api from "../../config/api";
import { useAuth } from "../../authContext";
import { Link, useNavigate } from "react-router-dom";
import "./auth.css";
import usePageMeta from "../../hooks/usePageMeta";


const Login = () => {
  usePageMeta("Sign in", "Sign in to your SafeArchive account to access your repositories.");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { setCurrentUser } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    try {
      setLoading(true);
      const res = await api.post("/login", {
        email: email.trim(),
        password,
      });
      // Access token stays in memory only (XSS-safe); refresh token is httpOnly cookie
      const { setAccessToken } = await import("../../config/api");
      setAccessToken(res.data.token);
      localStorage.setItem("userId", res.data.userId);
      setCurrentUser(res.data.userId);
      navigate("/", { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || "Login failed. Please check your credentials.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Brand */}
      <div className="auth-logo-area">
        <img src="/logo.png" alt="SafeArchive logo" style={{ width: "48px", height: "48px", borderRadius: "10px", objectFit: "cover" }} />
        <span className="auth-brand-name">SafeArchive</span>
        <p className="auth-tagline">Secure cloud-backed version control</p>
      </div>

      {/* Card */}
      <div className="auth-card">
        <h1>Sign in to SafeArchive</h1>

        {error && <div className="auth-error" role="alert">{error}</div>}

        <form onSubmit={handleLogin} noValidate>
          <div className="auth-field">
            <label className="auth-label" htmlFor="login-email">
              Email address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              className="auth-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              className="auth-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={loading}
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "12px", margin: "12px 0" }}>
            <hr style={{ flex: 1, borderColor: "#30363d" }} />
            <span style={{ color: "#6e7681", fontSize: "13px" }}>or</span>
            <hr style={{ flex: 1, borderColor: "#30363d" }} />
          </div>

          <button
            type="button"
            onClick={() => window.location.href = `${import.meta.env.VITE_API_URL || "http://localhost:3000"}/auth/google`}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "10px",
              padding: "10px",
              background: "#fff",
              color: "#3c4043",
              border: "1px solid #dadce0",
              borderRadius: "6px",
              cursor: "pointer",
              fontSize: "14px",
              fontWeight: 500,
            }}
          >
            <svg width="18" height="18" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.1 0 5.6 1.1 7.6 2.9l5.6-5.6C33.5 3.5 29.1 1.5 24 1.5 14.9 1.5 7.1 7.1 4.1 15l6.6 5.1C12.2 13.4 17.6 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.5 24c0-1.6-.1-3.1-.4-4.5H24v8.5h12.7c-.6 3-2.3 5.5-4.8 7.2l7.4 5.7C43.4 36.7 46.5 30.8 46.5 24z"/>
              <path fill="#FBBC05" d="M10.7 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.1.7-4.6L3.6 14.3A23 23 0 0 0 1.5 24c0 3.7.9 7.2 2.6 10.3l6.6-5.7z"/>
              <path fill="#34A853" d="M24 46.5c5.1 0 9.4-1.7 12.5-4.6l-7.4-5.7c-1.7 1.1-3.9 1.8-5.1 1.8-6.4 0-11.8-4-13.3-9.4l-6.6 5.1C7.1 40.9 14.9 46.5 24 46.5z"/>
            </svg>
            Continue with Google
          </button>
        </form>
      </div>

      {/* Footer */}
      <div className="auth-footer-card">
        New to SafeArchive?{" "}
        <Link to="/signup">Create an account</Link>
      </div>
    </div>
  );
};

export default Login;

