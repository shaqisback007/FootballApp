const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  getUserFromRequest,
  requireAdmin,
} = require("../../api/_auth");
const { createMockRes } = require("../helpers/mockRes");
const { createAuthToken } = require("../../lib/authToken");

process.env.AUTH_TOKEN_SECRET = "test-auth-secret";

describe("_auth", () => {
  it("getUserFromRequest returns null without header", () => {
    assert.equal(getUserFromRequest({ headers: {} }), null);
  });

  it("getUserFromRequest decodes bearer payload", () => {
    const payload = { userId: "1", isAdmin: true };
    const token = createAuthToken(payload);
    const user = getUserFromRequest({
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(user.userId, payload.userId);
    assert.equal(user.isAdmin, payload.isAdmin);
  });

  it("requireAdmin sends 403 when not admin", () => {
    const res = createMockRes();
    const user = requireAdmin(
      { headers: { authorization: "Bearer qqqq" } },
      res
    );
    assert.equal(user, null);
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.error, "Admin only");
  });

  it("requireAdmin returns user when admin", () => {
    const res = createMockRes();
    const token = createAuthToken({ isAdmin: true, userId: "x" });
    const user = requireAdmin(
      { headers: { authorization: `Bearer ${token}` } },
      res
    );
    assert.equal(user.isAdmin, true);
    assert.equal(res.statusCode, 200);
  });
});
