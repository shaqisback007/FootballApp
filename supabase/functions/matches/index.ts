import { withCors } from "../_shared/cors.ts";
import { requireAdmin } from "../_shared/auth.ts";
import { json, readJson } from "../_shared/http.ts";
import { getServiceClient } from "../_shared/supabase.ts";

Deno.serve((req) =>
  withCors(req, async () => {
    const db = getServiceClient();
    const url = new URL(req.url);
    const tournamentId = url.searchParams.get("tournamentId");

    if (req.method === "GET") {
      const { data, error } = await db
        .from("matches")
        .select(`
          *,
          team_a:teams!team_a_id(name, jersey_color),
          team_b:teams!team_b_id(name, jersey_color)
        `)
        .eq("tournament_id", tournamentId)
        .order("match_order", { ascending: true });

      if (error) return json({ error: error.message }, 500);

      const formatted = (data || []).map((match) => ({
        ...match,
        team_a_name: match.team_a?.name || match.team_a_name || "Unknown",
        team_b_name: match.team_b?.name || match.team_b_name || "Unknown",
      }));

      return json(formatted);
    }

    const admin = await requireAdmin(req);
    if (admin instanceof Response) return admin;

    const body = await readJson<{
      teamAId?: string;
      teamBId?: string;
      startTime?: string | null;
      tournamentId?: string;
      matchType?: string;
      matchId?: string;
      scoreA?: number | string | null;
      scoreB?: number | string | null;
      newOrder?: number;
      action?: string;
      id?: string;
    }>(req);

    if (req.method === "POST") {
      if (!body?.teamAId || !body?.teamBId || !body?.tournamentId) {
        return json({ error: "Missing required fields" }, 400);
      }

      const { data: teams, error: teamError } = await db
        .from("teams")
        .select("id, name")
        .in("id", [body.teamAId, body.teamBId]);

      if (teamError || !teams) {
        return json({ error: "Invalid Team IDs" }, 400);
      }

      const teamA = teams.find((team) => team.id === body.teamAId);
      const teamB = teams.find((team) => team.id === body.teamBId);

      if (!teamA || !teamB) {
        return json({ error: "One or both teams not found" }, 400);
      }

      const { data: maxData } = await db
        .from("matches")
        .select("match_order")
        .eq("tournament_id", body.tournamentId)
        .order("match_order", { ascending: false })
        .limit(1);

      const nextOrder =
        maxData && maxData.length > 0
          ? (maxData[0].match_order || 0) + 1
          : 1;

      const { data, error } = await db
        .from("matches")
        .insert({
          team_a_id: body.teamAId,
          team_b_id: body.teamBId,
          team_a_name: teamA.name,
          team_b_name: teamB.name,
          start_time: body.startTime || null,
          tournament_id: body.tournamentId,
          match_type: body.matchType || "normal",
          status: "scheduled",
          match_order: nextOrder,
        })
        .select();

      if (error) return json({ error: error.message }, 500);
      return json(data?.[0] ?? null);
    }

    if (req.method === "PUT") {
      if (body?.action === "reset") {
        const { error } = await db
          .from("matches")
          .update({
            score_a: null,
            score_b: null,
            status: "scheduled",
          })
          .eq("id", body.matchId);

        if (error) return json({ error: error.message }, 500);
        return json({ message: "Match reset" });
      }

      if (body?.teamAId && body?.teamBId) {
        const { data: teams } = await db
          .from("teams")
          .select("id, name")
          .in("id", [body.teamAId, body.teamBId]);

        const teamA = teams?.find((team) => team.id === body.teamAId);
        const teamB = teams?.find((team) => team.id === body.teamBId);

        const { error } = await db
          .from("matches")
          .update({
            team_a_id: body.teamAId,
            team_b_id: body.teamBId,
            team_a_name: teamA?.name,
            team_b_name: teamB?.name,
          })
          .eq("id", body.matchId);

        if (error) return json({ error: error.message }, 500);
        return json({ message: "Teams updated" });
      }

      if (body?.newOrder !== undefined) {
        const { error } = await db
          .from("matches")
          .update({ match_order: body.newOrder })
          .eq("id", body.matchId);

        if (error) return json({ error: error.message }, 500);
        return json({ message: "Reordered" });
      }

      const { error } = await db
        .from("matches")
        .update({
          score_a: body?.scoreA,
          score_b: body?.scoreB,
          status: "finished",
        })
        .eq("id", body?.matchId);

      if (error) return json({ error: error.message }, 500);
      return json({ message: "Score updated" });
    }

    if (req.method === "DELETE") {
      const { error } = await db.from("matches").delete().eq("id", body?.id);
      if (error) return json({ error: error.message }, 500);
      return json({ message: "Deleted" });
    }

    return json({ error: "Method not allowed" }, 405);
  }));
