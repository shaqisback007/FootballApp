/**
 * Build match rows for round-robin scheduling (circle method).
 * @param {object} params
 * @param {string} params.tournamentId
 * @param {Array<{id: string, name: string}>} params.teams
 * @param {number} [params.rounds=1] number of full round-robin cycles (home/away swaps)
 * @returns {Array<object>} rows suitable for matches.insert (without status; DB default applies)
 */
function buildRoundRobinSchedule({ tournamentId, teams, rounds = 1 }) {
  const schedule = [];
  const teamIds = teams.map((t) => t.id);

  if (teamIds.length % 2 !== 0) {
    teamIds.push(null);
  }

  const numTeams = teamIds.length;
  const matchesPerRound = numTeams / 2;
  const totalRounds = numTeams - 1;
  const loopCount = rounds || 1;
  const ids = [...teamIds];

  for (let loop = 0; loop < loopCount; loop++) {
    for (let round = 0; round < totalRounds; round++) {
      for (let match = 0; match < matchesPerRound; match++) {
        const home = ids[match];
        const away = ids[numTeams - 1 - match];

        if (home && away) {
          const realHomeId = loop % 2 === 0 ? home : away;
          const realAwayId = loop % 2 === 0 ? away : home;

          const teamA = teams.find((t) => t.id === realHomeId);
          const teamB = teams.find((t) => t.id === realAwayId);

          schedule.push({
            tournament_id: tournamentId,
            team_a_id: teamA.id,
            team_b_id: teamB.id,
            team_a_name: teamA.name,
            team_b_name: teamB.name,
            start_time: new Date().toISOString(),
            match_order: schedule.length + 1,
            match_type: "normal",
          });
        }
      }
      ids.splice(1, 0, ids.pop());
    }
  }

  return schedule;
}

module.exports = { buildRoundRobinSchedule };
