/**
 * Optional CORS for split hosting (e.g. UI on GitHub Pages, API on Vercel).
 * Set ALLOW_ORIGIN to a comma-separated list of allowed browser origins, or "*".
 * If unset, handlers behave as before (no CORS headers).
 */
function allowedOriginForRequest(req) {
  const raw = process.env.ALLOW_ORIGIN;
  if (raw == null || String(raw).trim() === "") return null;
  const configured = String(raw).trim();
  if (configured === "*") return "*";
  const list = configured
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const origin = req.headers.origin;
  if (origin && list.includes(origin)) return origin;
  if (list.length === 1) return list[0];
  return null;
}

function setCorsHeaders(res, allowOrigin) {
  if (!allowOrigin) return;
  res.setHeader("Access-Control-Allow-Origin", allowOrigin);
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, OPTIONS"
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  );
  res.setHeader("Access-Control-Max-Age", "86400");
}

function withCors(handler) {
  return async (req, res) => {
    const allow = allowedOriginForRequest(req);
    if (!allow) return handler(req, res);

    if (req.method === "OPTIONS") {
      setCorsHeaders(res, allow === "*" ? "*" : allow);
      res.status(204).end();
      return;
    }

    const origEnd = res.end.bind(res);
    res.end = (...args) => {
      setCorsHeaders(res, allow === "*" ? "*" : allow);
      return origEnd(...args);
    };
    const origJson = res.json.bind(res);
    res.json = (body) => {
      setCorsHeaders(res, allow === "*" ? "*" : allow);
      return origJson(body);
    };

    return handler(req, res);
  };
}

module.exports = { withCors, allowedOriginForRequest, setCorsHeaders };
