import React, { createContext, useState, useEffect, useContext } from "react";
import { setAccessToken, clearAccessToken } from "./config/api";
import axios from "axios";
import { BASE_URL } from "./config/api";

const AuthContext = createContext();

export const useAuth = () => {
  return useContext(AuthContext);
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // On mount: attempt a silent token refresh using the httpOnly cookie.
  // This restores the session after a page reload without exposing tokens to localStorage.
  useEffect(() => {
    const userId = localStorage.getItem("userId");
    if (!userId) {
      setAuthLoading(false);
      return;
    }

    axios
      .post(`${BASE_URL}/refresh-token`, {}, { withCredentials: true })
      .then(({ data }) => {
        setAccessToken(data.token);
        setCurrentUser(userId);
      })
      .catch(() => {
        // Refresh cookie expired — clear stale userId and force re-login
        localStorage.removeItem("userId");
        clearAccessToken();
      })
      .finally(() => {
        setAuthLoading(false);
      });
  }, []);

  const logout = async () => {
    try {
      await axios.post(`${BASE_URL}/logout`, {}, { withCredentials: true });
    } catch (_) {
      // best-effort
    }
    clearAccessToken();
    localStorage.removeItem("userId");
    setCurrentUser(null);
    window.location.href = "/auth";
  };

  const value = {
    currentUser,
    setCurrentUser,
    authLoading,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
