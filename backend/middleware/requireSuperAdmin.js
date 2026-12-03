/**
 * Strict platform-console guard.
 *
 * `protect` has already resolved req.user from the database, so this check
 * cannot be spoofed by a stale frontend role. Chef and vendor tokens always
 * receive 403 — they must never reach /api/admin/*.
 */
const SUPER_ADMIN_ROLES = ["superAdmin", "super_admin", "admin"];

export const requireSuperAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      code: "NOT_AUTHENTICATED",
      message: "Not authorized",
    });
  }

  if (!SUPER_ADMIN_ROLES.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      code: "SUPER_ADMIN_ONLY",
      message: "Forbidden. Platform console access requires a super admin account.",
    });
  }

  next();
};

export default requireSuperAdmin;
