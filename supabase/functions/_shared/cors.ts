function allowedOriginForRequest(req: Request): string | null {
  const raw = Deno.env.get("ALLOW_ORIGIN");
  if (raw == null || raw.trim() === "") return null;
  if (raw.trim() === "*") return "*";

  const allowed = raw
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  const origin = req.headers.get("origin");
  if (origin && allowed.includes(origin)) return origin;
  if (allowed.length === 1) return allowed[0];
  return null;
}

function applyCorsHeaders(headers: Headers, allowOrigin: string) {
  headers.set("Access-Control-Allow-Origin", allowOrigin);
  headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  headers.set("Access-Control-Max-Age", "86400");
}

export async function withCors(
  req: Request,
  handler: () => Promise<Response> | Response,
) {
  const allowOrigin = allowedOriginForRequest(req);

  if (allowOrigin && req.method === "OPTIONS") {
    const headers = new Headers();
    applyCorsHeaders(headers, allowOrigin);
    return new Response(null, { status: 204, headers });
  }

  const response = await handler();
  if (!allowOrigin) return response;

  const headers = new Headers(response.headers);
  applyCorsHeaders(headers, allowOrigin);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
