const { describe, it, before } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const { createLoginHandler } = require("../../api/login");
const { createMockRes } = require("../helpers/mockRes");
const { decodeAuthToken } = require("../../lib/authToken");

process.env.AUTH_TOKEN_SECRET = "test-auth-secret";

describe("login handler", () => {
  const hash = bcrypt.hashSync("secret", 4);
  let login;

  before(() => {
    const client = {
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  single: async () => ({
                    data: {
                      id: "user-1",
                      username: "alice",
                      password: hash,
                      is_admin: true,
                    },
                    error: null,
                  }),
                };
              },
            };
          },
        };
      },
    };
    login = createLoginHandler(client);
  });

  it("rejects non-POST", async () => {
    const res = createMockRes();
    await login({ method: "GET", body: {} }, res);
    assert.equal(res.statusCode, 405);
  });

  it("requires username and password", async () => {
    const res = createMockRes();
    await login({ method: "POST", body: {} }, res);
    assert.equal(res.statusCode, 400);
  });

  it("returns token on success", async () => {
    const res = createMockRes();
    await login(
      { method: "POST", body: { username: "alice", password: "secret" } },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.ok(res.body.token);
    const decoded = decodeAuthToken(res.body.token);
    assert.equal(decoded.username, "alice");
    assert.equal(decoded.isAdmin, true);
  });
});
