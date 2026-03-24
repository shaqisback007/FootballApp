const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { buildRoundRobinSchedule } = require("../../lib/roundRobin");

describe("buildRoundRobinSchedule", () => {
  const tid = "tournament-1";
  const teams = [
    { id: "a", name: "Team A" },
    { id: "b", name: "Team B" },
    { id: "c", name: "Team C" },
  ];

  it("builds single round-robin for 3 teams (odd → bye slot)", () => {
    const rows = buildRoundRobinSchedule({
      tournamentId: tid,
      teams,
      rounds: 1,
    });
    assert.equal(rows.length, 3);
    assert.ok(rows.every((r) => r.tournament_id === tid));
    assert.ok(rows.every((r) => r.match_type === "normal"));
    const orders = rows.map((r) => r.match_order).sort((x, y) => x - y);
    assert.deepEqual(orders, [1, 2, 3]);
  });

  it("doubles match count when rounds is 2", () => {
    const once = buildRoundRobinSchedule({
      tournamentId: tid,
      teams,
      rounds: 1,
    });
    const twice = buildRoundRobinSchedule({
      tournamentId: tid,
      teams,
      rounds: 2,
    });
    assert.equal(twice.length, once.length * 2);
  });

  it("pairs all teams for even count", () => {
    const even = [
      { id: "1", name: "T1" },
      { id: "2", name: "T2" },
      { id: "3", name: "T3" },
      { id: "4", name: "T4" },
    ];
    const rows = buildRoundRobinSchedule({
      tournamentId: tid,
      teams: even,
      rounds: 1,
    });
    assert.equal(rows.length, 6);
  });
});
