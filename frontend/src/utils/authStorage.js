/**
 * Role-scoped session storage.
 *
 * Each console keeps its own token so a Chef login in one tab can never
 * overwrite or leak into the Super Admin or Vendor session in another tab.
 * The active scope is derived from the URL prefix of the tab.
 */
const SCOPES = {
  admin: "df_admin_auth",
  vendor: "df_vendor_auth",
  chef: "df_chef_auth",
};

const ROLE_SCOPE = {
  superAdmin: "admin",
  super_admin: "admin",
  admin: "admin",
  vendorAdmin: "vendor",
  chef: "chef",
};

const LEGACY_TOKEN_KEY = "token";
const LEGACY_USER_KEY = "user";

const safeParse = (raw) => {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const scopeForPath = (pathname) => {
  const path =
    pathname || (typeof window !== "undefined" ? window.location.pathname : "/");
  if (path.startsWith("/admin")) return "admin";
  if (path.startsWith("/chef")) return "chef";
  if (path.startsWith("/vendor")) return "vendor";
  return null;
};

export const scopeForRole = (role) => ROLE_SCOPE[role] || null;

export const readScope = (scope) => {
  if (!scope || !SCOPES[scope]) return { token: null, user: null };
  try {
    const raw = localStorage.getItem(SCOPES[scope]);
    const parsed = safeParse(raw);
    if (!parsed || !parsed.token) return { token: null, user: null };
    return { token: parsed.token, user: parsed.user || null };
  } catch {
    return { token: null, user: null };
  }
};

export const readAuth = (scope) => readScope(scope || scopeForPath());

export const saveAuth = (roleOrScope, token, user) => {
  const scope = SCOPES[roleOrScope] ? roleOrScope : scopeForRole(roleOrScope);
  if (!scope || !token) return null;

  try {
    localStorage.setItem(SCOPES[scope], JSON.stringify({ token, user: user || {} }));
  } catch {
    /* storage full / disabled */
  }

  return scope;
};

export const updateAuthUser = (patch) => {
  const scope = scopeForPath();
  if (!scope) return;
  const current = readScope(scope);
  if (!current.token) return;

  const nextUser = { ...(current.user || {}), ...(patch || {}) };
  try {
    localStorage.setItem(
      SCOPES[scope],
      JSON.stringify({ token: current.token, user: nextUser })
    );
  } catch {
    /* ignore */
  }
};

export const clearAuth = (scope) => {
  const target = scope || scopeForPath();
  try {
    if (target && SCOPES[target]) {
      localStorage.removeItem(SCOPES[target]);
    } else {
      // Explicit logout without a path (or unexpected route): clear every scope.
      Object.values(SCOPES).forEach((key) => localStorage.removeItem(key));
    }
  } catch {
    /* ignore */
  }
};

export const homeForRole = (role) => {
  if (role === "chef") return "/chef/dashboard";
  if (role === "superAdmin" || role === "super_admin" || role === "admin") {
    return "/admin/dashboard";
  }
  if (role === "vendorAdmin") return "/vendor/dashboard";
  return "/login";
};

/**
 * Move a pre-existing single-session login into its role-scoped key once.
 */
export const migrateLegacySession = () => {
  if (typeof window === "undefined") return;

  try {
    const token = localStorage.getItem(LEGACY_TOKEN_KEY);
    const user = safeParse(localStorage.getItem(LEGACY_USER_KEY));

    if (!token || !user?.role) return;

    const scope = scopeForRole(user.role);
    if (!scope) return;

    if (!readScope(scope).token) {
      saveAuth(scope, token, user);
    }

    // The old shared keys are what leaked between consoles.
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem(LEGACY_USER_KEY);
  } catch {
    /* ignore */
  }
};

migrateLegacySession();
