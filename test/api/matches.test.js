const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { createMatchesHandler } = require("../../api/matches");
const { createMockRes } = require("../helpers/mockRes");

describe("matches handler", () => {
  it("POST returns 403 without admin token", async () => {
    let dbCalls = 0;
    const db = {
      from() {
        dbCalls++;
        return {};
      },
    };
    const handler = createMatchesHandler(db);
    const res = createMockRes();
    await handler(
      {
        method: "POST",
        headers: {},
        query: {},
        body: { teamAId: "a", teamBId: "b", tournamentId: "t" },
      },
      res
    );
    assert.equal(res.statusCode, 403);
    assert.equal(dbCalls, 0);
  });

  it("GET returns formatted matches from mock db", async () => {
    const rows = [
      {
        id: "m1",
        team_a_name: "Legacy A",
        team_b_name: "Legacy B",
        team_a: { name: "A", jersey_color: "#fff" },
        team_b: { name: "B", jersey_color: "#000" },
      },
    ];
    const db = {
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  order() {
                    return Promise.resolve({ data: rows, error: null });
                  },
                };
              },
            };
          },
        };
      },
    };
    const handler = createMatchesHandler(db);
    const res = createMockRes();
    await handler(
      { method: "GET", headers: {}, query: { tournamentId: "t1" } },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body[0].team_a_name, "A");
    assert.equal(res.body[0].team_b_name, "B");
  });
});
