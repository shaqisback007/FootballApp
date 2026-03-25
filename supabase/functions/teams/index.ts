import { withCors } from "../_shared/cors.ts";
import { getUserFromRequest } from "../_shared/auth.ts";
import { json, readJson } from "../_shared/http.ts";
import { getServiceClient } from "../_shared/supabase.ts";

Deno.serve((req) =>
  withCors(req, async () => {
    const db = getServiceClient();
    const user = await getUserFromRequest(req);
    const url = new URL(req.url);
    const tournamentId = url.searchParams.get("tournamentId");

    if (req.method === "GET") {
      const { data, error } = await db
        .from("teams")
        .select("*, team_players(player_id, players(*))")
        .eq("tournament_id", tournamentId)
        .order("name");

      if (error) return json({ error: error.message }, 500);
      return json(data);
    }

    if (!user || !user.isAdmin) {
      return json({ error: "Admin only" }, 403);
    }

    const body = await readJson<{
      action?: string;
      teamId?: string;
      playerId?: string;
      tournamentId?: string;
      name?: string;
      jerseyColor?: string;
      id?: string;
    }>(req);

    if (req.method === "POST") {
      const { error } = await db.from("teams").insert({
        name: body?.name,
        tournament_id: body?.tournamentId,
        jersey_color: body?.jerseyColor || "#ffffff",
      });

      if (error) return json({ error: error.message }, 500);
      return json({ message: "Team created" });
    }

    if (req.method === "PUT") {
      if (body?.action === "edit") {
        const { error } = await db
          .from("teams")
          .update({ name: body.name, jersey_color: body.jerseyColor })
          .eq("id", body.teamId);

        if (error) return json({ error: error.message }, 500);
        return json({ message: "Team updated" });
      }

      if (body?.action === "add_player") {
        const { error } = await db
          .from("team_players")
          .insert({ team_id: body.teamId, player_id: body.playerId });

        if (error) return json({ error: error.message }, 500);
        return json({ message: "Player added" });
      }

      if (body?.action === "remove_player") {
        const { error } = await db
          .from("team_players")
          .delete()
          .eq("team_id", body.teamId)
          .eq("player_id", body.playerId);

        if (error) return json({ error: error.message }, 500);
        return json({ message: "Player removed" });
      }
    }

    if (req.method === "DELETE") {
      const { error } = await db.from("teams").delete().eq("id", body?.id);
      if (error) return json({ error: error.message }, 500);
      return json({ message: "Deleted" });
    }

    return json({ error: "Method not allowed" }, 405);
  }));
