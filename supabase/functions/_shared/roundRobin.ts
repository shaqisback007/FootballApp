type Team = {
  id: string;
  name: string;
};

type BuildRoundRobinParams = {
  tournamentId: string;
  teams: Team[];
  rounds?: number;
};

export function buildRoundRobinSchedule({
  tournamentId,
  teams,
  rounds = 1,
}: BuildRoundRobinParams) {
  const schedule = [];
  const teamIds = teams.map((team) => team.id);

  if (teamIds.length % 2 !== 0) {
    teamIds.push(null);
  }

  const numTeams = teamIds.length;
  const matchesPerRound = numTeams / 2;
  const totalRounds = numTeams - 1;
  const loopCount = rounds || 1;
  const ids = [...teamIds];

  for (let loop = 0; loop < loopCount; loop += 1) {
    for (let round = 0; round < totalRounds; round += 1) {
      for (let match = 0; match < matchesPerRound; match += 1) {
        const home = ids[match];
        const away = ids[numTeams - 1 - match];

        if (home && away) {
          const realHomeId = loop % 2 === 0 ? home : away;
          const realAwayId = loop % 2 === 0 ? away : home;

          const teamA = teams.find((team) => team.id === realHomeId);
          const teamB = teams.find((team) => team.id === realAwayId);

          if (!teamA || !teamB) continue;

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
      ids.splice(1, 0, ids.pop() ?? null);
    }
  }

  return schedule;
}
