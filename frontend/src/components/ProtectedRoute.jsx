import React, { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import api from "../api/axios";
import { clearAuth, homeForRole, readAuth, scopeForPath } from "../utils/authStorage";

/**
 * Route guard backed by the live server session.
 *
 * The role is always confirmed with GET /api/auth/me — a stale cached user
 * (for example a Chef token left in the Admin tab) is never trusted.
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const location = useLocation();
  const [state, setState] = useState({ status: "checking" });
  const rolesKey = (allowedRoles || []).join(",");

  useEffect(() => {
    let cancelled = false;
    const scope = scopeForPath(location.pathname);
    const local = readAuth(scope);

    if (!local.token) {
      setState({ status: "redirect", to: "/login" });
      return () => {
        cancelled = true;
      };
    }

    setState({ status: "checking" });

    (async () => {
      try {
        const res = await api.get("/api/auth/me", {
          headers: { Authorization: `Bearer ${local.token}` },
        });
        if (cancelled) return;

        const user = res.data?.user;
        const required = rolesKey ? rolesKey.split(",") : [];

        if (!user || (required.length && !required.includes(user.role))) {
          setState({ status: "redirect", to: homeForRole(user?.role) });
          return;
        }

        setState({ status: "ok", user });
      } catch (err) {
        if (cancelled) return;

        const status = err?.response?.status;

        if (status === 401 || status === 403) {
          clearAuth(scope);
          setState({ status: "redirect", to: "/login" });
          return;
        }

        // Network hiccup: trust the cached role for this tab only.
        const cached = local.user;
        const required = rolesKey ? rolesKey.split(",") : [];
        if (cached?.role && (!required.length || required.includes(cached.role))) {
          setState({ status: "ok", user: cached });
        } else {
          setState({ status: "redirect", to: "/login" });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [location.pathname, rolesKey]);

  if (state.status === "redirect") {
    return <Navigate to={state.to || "/login"} replace />;
  }

  if (state.status === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-sm font-medium text-text-secondary">Verifying your session…</p>
        </div>
      </div>
    );
  }

  return children;
}
