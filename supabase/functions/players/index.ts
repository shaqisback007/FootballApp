import { withCors } from "../_shared/cors.ts";
import { getUserFromRequest } from "../_shared/auth.ts";
import { json, readJson } from "../_shared/http.ts";
import { getServiceClient } from "../_shared/supabase.ts";

Deno.serve((req) =>
  withCors(req, async () => {
    const db = getServiceClient();
    const user = await getUserFromRequest(req);

    if (req.method === "GET") {
      const { data, error } = await db.from("players").select("*").order("name");
      if (error) return json({ error: error.message }, 500);
      return json(data);
    }

    if (!user || !user.isAdmin) {
      return json({ error: "Admin only" }, 403);
    }

    const body = await readJson<{ name?: string; id?: string }>(req);

    if (req.method === "POST") {
      if (!body?.name) return json({ error: "Name required" }, 400);

      const { data, error } = await db
        .from("players")
        .insert({ name: body.name })
        .select()
        .single();

      if (error) return json({ error: error.message }, 500);
      return json(data);
    }

    if (req.method === "DELETE") {
      const { error } = await db.from("players").delete().eq("id", body?.id);
      if (error) return json({ error: error.message }, 500);
      return json({ message: "Deleted" });
    }

    return json({ error: "Method not allowed" }, 405);
  }));
