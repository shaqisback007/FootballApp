const { supabase } = require("./_supabase");
const { requireAdmin } = require("./_auth");
const { buildRoundRobinSchedule } = require("../lib/roundRobin");
const { withCors } = require("./_cors");

async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  if (!requireAdmin(req, res)) return;

  const { tournamentId, action, rounds } = req.body;

  if (action === "clear") {
    await supabase.from("matches").delete().eq("tournament_id", tournamentId);
    return res.json({ message: "Fixtures Cleared" });
  }

  const { data: teams } = await supabase
    .from("teams")
    .select("*")
    .eq("tournament_id", tournamentId);
  if (!teams || teams.length < 2)
    return res.status(400).json({ error: "Need 2+ teams" });

  const schedule = buildRoundRobinSchedule({
    tournamentId,
    teams,
    rounds,
  });

  const { error } = await supabase.from("matches").insert(schedule);
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ message: `Generated ${schedule.length} matches!` });
}

module.exports = withCors(handler);
