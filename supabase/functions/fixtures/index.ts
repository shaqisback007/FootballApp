import { withCors } from "../_shared/cors.ts";
import { requireAdmin } from "../_shared/auth.ts";
import { json, readJson } from "../_shared/http.ts";
import { buildRoundRobinSchedule } from "../_shared/roundRobin.ts";
import { getServiceClient } from "../_shared/supabase.ts";

Deno.serve((req) =>
  withCors(req, async () => {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const admin = await requireAdmin(req);
    if (admin instanceof Response) return admin;

    const body = await readJson<{
      tournamentId?: string;
      action?: string;
      rounds?: number;
    }>(req);
    const db = getServiceClient();

    if (body?.action === "clear") {
      await db.from("matches").delete().eq("tournament_id", body.tournamentId);
      return json({ message: "Fixtures Cleared" });
    }

    const { data: teams } = await db
      .from("teams")
      .select("*")
      .eq("tournament_id", body?.tournamentId);

    if (!teams || teams.length < 2) {
      return json({ error: "Need 2+ teams" }, 400);
    }

    const schedule = buildRoundRobinSchedule({
      tournamentId: body?.tournamentId ?? "",
      teams,
      rounds: body?.rounds,
    });

    const { error } = await db.from("matches").insert(schedule);
    if (error) return json({ error: error.message }, 500);
    return json({ message: `Generated ${schedule.length} matches!` });
  }));
