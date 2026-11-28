import React, { useEffect } from "react";
import { useNavigate, useRoutes } from "react-router-dom";

// Pages List
import Dashboard from "./components/dashboard/Dashboard";
import Profile from "./components/user/Profile";
import Login from "./components/auth/Login";
import Signup from "./components/auth/Signup";
import CreateRepository from "./components/CreateRepository";
import RepoDetail from "./components/repo/RepoDetail";
import SearchPage from "./components/search/SearchPage";
import OrgPage from "./components/org/OrgPage";
import OAuthCallback from "./components/auth/OAuthCallback";

// Auth Context
import { useAuth } from "./authContext";

const ProjectRoutes = () => {
  const { currentUser, setCurrentUser, authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return; // wait for silent refresh to complete

    const userId = localStorage.getItem("userId");

    if (userId && !currentUser) {
      setCurrentUser(userId);
    }

    if (
      !userId &&
      !["/auth", "/signup", "/oauth-callback"].includes(window.location.pathname)
    ) {
      navigate("/auth");
    }

    if (userId && window.location.pathname === "/auth") {
      navigate("/");
    }
  }, [currentUser, navigate, setCurrentUser, authLoading]);

  let element = useRoutes([
    {
      path: "/",
      element: <Dashboard />,
    },
    {
      path: "/auth",
      element: <Login />,
    },
    {
      path: "/signup",
      element: <Signup />,
    },
    {
      path: "/profile",
      element: <Profile />,
    },
    {
      path: "/repo/create",
      element: <CreateRepository />,
    },
    {
      path: "/create",
      element: <CreateRepository />,
    },
    {
      path: "/repo/:id",
      element: <RepoDetail />,
    },
    {
      path: "/repo/detail/:id",
      element: <RepoDetail />,
    },
    {
      path: "/search",
      element: <SearchPage />,
    },
    {
      path: "/org",
      element: <OrgPage />,
    },
    {
      path: "/org/:slug",
      element: <OrgPage />,
    },
    {
      path: "/oauth-callback",
      element: <OAuthCallback />,
    },
  ]);

  return element;
};

export default ProjectRoutes;
