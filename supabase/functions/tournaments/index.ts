import { withCors } from "../_shared/cors.ts";
import { getUserFromRequest } from "../_shared/auth.ts";
import { json, readJson } from "../_shared/http.ts";
import { getServiceClient } from "../_shared/supabase.ts";

Deno.serve((req) =>
  withCors(req, async () => {
    const db = getServiceClient();
    const user = await getUserFromRequest(req);

    if (req.method === "GET") {
      const { data, error } = await db
        .from("tournaments")
        .select("*")
        .order("tournament_date", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json(data);
    }

    if (!user || !user.isAdmin) {
      return json({ error: "Admin only" }, 403);
    }

    const body = await readJson<{ id?: string; name?: string; date?: string | null }>(req);

    if (req.method === "POST") {
      if (!body?.name) return json({ error: "Name required" }, 400);

      const { data, error } = await db
        .from("tournaments")
        .insert({ name: body.name, tournament_date: body.date ?? null })
        .select()
        .single();

      if (error) return json({ error: error.message }, 500);
      return json(data);
    }

    if (req.method === "PUT") {
      const { error } = await db
        .from("tournaments")
        .update({ name: body?.name, tournament_date: body?.date ?? null })
        .eq("id", body?.id);

      if (error) return json({ error: error.message }, 500);
      return json({ message: "Updated" });
    }

    if (req.method === "DELETE") {
      const { error } = await db.from("tournaments").delete().eq("id", body?.id);
      if (error) return json({ error: error.message }, 500);
      return json({ message: "Deleted" });
    }

    return json({ error: "Method not allowed" }, 405);
  }));
