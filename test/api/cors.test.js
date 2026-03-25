const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { allowedOriginForRequest, withCors } = require("../../api/_cors");
const { createMockRes } = require("../helpers/mockRes");

describe("api/_cors", () => {
  const prev = process.env.ALLOW_ORIGIN;

  afterEach(() => {
    if (prev === undefined) delete process.env.ALLOW_ORIGIN;
    else process.env.ALLOW_ORIGIN = prev;
  });

  it("allowedOriginForRequest is null when ALLOW_ORIGIN unset", () => {
    delete process.env.ALLOW_ORIGIN;
    assert.equal(
      allowedOriginForRequest({ headers: { origin: "https://a.com" } }),
      null
    );
  });

  it("allowedOriginForRequest echoes Origin when it is in the list", () => {
    process.env.ALLOW_ORIGIN = "https://a.com,https://b.com";
    assert.equal(
      allowedOriginForRequest({ headers: { origin: "https://b.com" } }),
      "https://b.com"
    );
  });

  it("OPTIONS short-circuits with 204 when CORS is enabled", async () => {
    process.env.ALLOW_ORIGIN = "*";
    const wrapped = withCors(async () => {
      assert.fail("inner handler should not run for OPTIONS");
    });
    const headers = {};
    const res = {
      statusCode: 0,
      setHeader(k, v) {
        headers[k] = v;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      end() {},
    };
    await wrapped({ method: "OPTIONS", headers: {} }, res);
    assert.equal(res.statusCode, 204);
    assert.equal(headers["Access-Control-Allow-Origin"], "*");
  });

  it("withCors delegates to handler when CORS is disabled", async () => {
    delete process.env.ALLOW_ORIGIN;
    const wrapped = withCors(async (req, res) => {
      res.json({ ok: true });
    });
    const res = createMockRes();
    await wrapped({ method: "GET", headers: {} }, res);
    assert.equal(res.body.ok, true);
  });
});
