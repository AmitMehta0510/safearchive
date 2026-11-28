import React, { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { setAccessToken } from "../../config/api";

/**
 * Landing page for the Google OAuth redirect.
 * URL: /oauth-callback?access_token=...&userId=...&username=...
 * Stores credentials and navigates to dashboard.
 */
const OAuthCallback = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const token = searchParams.get("access_token");
    const userId = searchParams.get("userId");
    const username = searchParams.get("username");
    const error = searchParams.get("error");

    if (error || !token || !userId) {
      navigate("/auth?error=oauth_failed");
      return;
    }

    setAccessToken(token);
    localStorage.setItem("userId", userId);
    if (username) localStorage.setItem("username", username);

    navigate("/", { replace: true });
  }, [navigate, searchParams]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        color: "#c9d1d9",
        background: "#0d1117",
        gap: "16px",
      }}
    >
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="#1f6feb" strokeWidth="2" />
        <path d="M12 7v5l3 3" stroke="#58a6ff" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span style={{ fontSize: "18px" }}>Signing you in with Google…</span>
    </div>
  );
};

export default OAuthCallback;
