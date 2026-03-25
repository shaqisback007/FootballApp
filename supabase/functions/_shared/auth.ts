import { json } from "./http.ts";
import { decodeAuthToken } from "./token.ts";

export async function getUserFromRequest(req: Request) {
  const auth = req.headers.get("authorization");
  if (!auth) return null;

  const parts = auth.split(/\s+/);
  if (parts.length < 2 || !parts[1]) return null;
  return await decodeAuthToken(parts[1]);
}

export async function requireAdmin(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user || !user.isAdmin) {
    return json({ error: "Admin only" }, 403);
  }
  return user;
}
