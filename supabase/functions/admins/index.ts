import { hashSync } from "npm:bcryptjs";
import { withCors } from "../_shared/cors.ts";
import { requireAdmin } from "../_shared/auth.ts";
import { json, readJson } from "../_shared/http.ts";
import { getServiceClient } from "../_shared/supabase.ts";

Deno.serve((req) =>
  withCors(req, async () => {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const admin = await requireAdmin(req);
    if (admin instanceof Response) return admin;

    const body = await readJson<{ username?: string; password?: string }>(req);
    if (!body?.username || !body?.password) {
      return json({ error: "Missing fields" }, 400);
    }

    const db = getServiceClient();
    const hash = hashSync(body.password, 10);

    const { error } = await db.from("users").insert({
      username: body.username,
      password: hash,
      is_admin: true,
    });

    if (error) return json({ error: error.message }, 500);
    return json({ message: "New Admin Created" });
  }));
