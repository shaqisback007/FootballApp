const { decodeAuthToken } = require("../lib/authToken");

/**
 * Decodes and verifies the signed auth token from Authorization: Bearer <token>.
 * Server-side only; keep AUTH_TOKEN_SECRET and SUPABASE_SERVICE_ROLE_KEY off the client.
 */
function getUserFromRequest(req) {
  try {
    const auth = req.headers.authorization;
    if (!auth) return null;
    const parts = auth.split(/\s+/);
    if (parts.length < 2 || !parts[1]) return null;
    return decodeAuthToken(parts[1]);
  } catch {
    return null;
  }
}

/**
 * Sends 403 and returns null if the caller is not an admin.
 */
function requireAdmin(req, res) {
  const user = getUserFromRequest(req);
  if (!user || !user.isAdmin) {
    res.status(403).json({ error: "Admin only" });
    return null;
  }
  return user;
}

module.exports = { getUserFromRequest, requireAdmin };
