/* eslint-disable @typescript-eslint/no-require-imports */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");

const cache = new Map();
const aliases = {
  "@/domain/matches/scoring": "src/domain/matches/scoring.ts",
  "@/domain/tournament/bracket": "src/domain/tournament/bracket.ts",
  "@/domain/standings/calculate": "src/domain/standings/calculate.ts",
  "@/domain/tournament/seed": "src/domain/tournament/seed.ts",
  "@/features/players/services/player.service": "src/features/players/services/player.service.ts",
  "@/features/teams/services/team.service": "src/features/teams/services/team.service.ts",
  "@/features/tournaments/services/tournament.service": "src/features/tournaments/services/tournament.service.ts",
  "@/features/brackets/services/bracket.service": "src/features/brackets/services/bracket.service.ts",
  "@/lib/utils": "src/lib/utils.ts",
  "@/lib/storage/storage.types": "src/lib/storage/storage.types.ts",
  "@/lib/storage/storage.service": "src/lib/storage/storage.service.ts",
  "@/lib/validations/database.schema": "src/lib/validations/database.schema.ts",
};

function loadTypeScript(relativePath) {
  if (cache.has(relativePath)) return cache.get(relativePath);
  const source = fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const loaded = { exports: {} };
  cache.set(relativePath, loaded.exports);
  const localRequire = (specifier) => aliases[specifier] ? loadTypeScript(aliases[specifier]) : require(specifier);
  new Function("exports", "require", "module", output)(loaded.exports, localRequire, loaded);
  return loaded.exports;
}

const { generateRoundRobin, generateSingleElimination } = loadTypeScript("src/domain/tournament/bracket.ts");
const { validateMatchScores } = loadTypeScript("src/domain/matches/scoring.ts");
const { confirmMatchResult } = loadTypeScript("src/features/matches/services/match.service.ts");
const { calculateStandings } = loadTypeScript("src/domain/standings/calculate.ts");
const { createInitialDatabase } = loadTypeScript("src/domain/tournament/seed.ts");
const { registerNamedEntry, removeRegistrationEntry, updateRegistrationEntry } = loadTypeScript("src/features/teams/services/team.service.ts");
const { removeTournamentCategory, removeTournament, updateTournament, updateTournamentCategory } = loadTypeScript("src/features/tournaments/services/tournament.service.ts");
const { generateCategoryMatches, generateCategoryElimination } = loadTypeScript("src/features/brackets/services/bracket.service.ts");
const { appDatabaseSchema } = loadTypeScript("src/lib/validations/database.schema.ts");
const { loadDatabase } = loadTypeScript("src/lib/storage/storage.service.ts");

const fixedTime = "2026-12-07T12:00:00.000Z";
const teamIds = ["team-a", "team-b", "team-c", "team-d"];
const category = {
  id: "category-open",
  tournamentId: "tournament-test",
  name: "Open Singles",
  type: "singles",
  gender: "open",
  format: "single-elimination",
  pointsToWin: 11,
  winByTwo: true,
  bestOf: 1,
  participants: teamIds,
};

function makeDatabase() {
  const testCategory = { ...category, participants: [...category.participants] };
  const matches = generateSingleElimination("tournament-test", testCategory.id, teamIds, fixedTime);
  return {
    version: 1,
    players: [],
    tournaments: [{
      id: "tournament-test",
      name: "Test Open",
      venue: "Court 1",
      startDate: fixedTime,
      endDate: fixedTime,
      status: "ongoing",
      categories: [testCategory],
      courtCount: 1,
      createdAt: fixedTime,
      updatedAt: fixedTime,
    }],
    teams: teamIds.map((id) => ({ id, tournamentId: "tournament-test", categoryId: category.id, name: id, playerIds: [`player-${id}`] })),
    matches,
    resultAudit: [],
    settings: { organizationName: "Test Club", defaultPointsToWin: 11, defaultCourtCount: 1 },
  };
}

function makeLegacyDemoDatabase() {
  const names = ["Jordan Lee", "Morgan Patel", "Casey Rivera", "Sam Bennett", "Taylor Brooks", "Avery Kim", "Drew Carter", "Jamie Ellis"];
  const tournamentId = "tournament-winter-rally";
  const categoryId = "category-open-singles";
  const players = names.map((name, index) => {
    const [firstName, ...lastParts] = name.split(" ");
    return { id: `player-${index + 1}`, firstName, lastName: lastParts.join(" "), createdAt: fixedTime, updatedAt: fixedTime };
  });
  const teams = players.map((player, index) => ({ id: `team-${index + 1}`, tournamentId, categoryId, name: `${player.firstName} ${player.lastName}`, playerIds: [player.id], seed: index + 1 }));
  const demoCategory = { id: categoryId, tournamentId, name: "Open Singles", type: "singles", gender: "open", format: "single-elimination", maxParticipants: 16, pointsToWin: 11, winByTwo: true, bestOf: 1, participants: teams.map((team) => team.id) };
  const tournament = { id: tournamentId, name: "Winter Rally Open", description: "Riverside Club winter singles championship.", venue: "Riverside Courts", startDate: "2026-12-12T09:00:00.000Z", endDate: "2026-12-12T16:00:00.000Z", status: "registration", courtCount: 8, createdAt: fixedTime, updatedAt: fixedTime, categories: [demoCategory] };
  return { version: 1, players, tournaments: [tournament], teams, matches: generateSingleElimination(tournamentId, categoryId, teams.map((team) => team.id), fixedTime), resultAudit: [], settings: { organizationName: "Riverside Club", defaultPointsToWin: 11, defaultCourtCount: 8 } };
}

test("generates elimination byes and complete round-robin fixtures", () => {
  const bracket = generateSingleElimination("t", "c", ["a", "b", "c", "d", "e"], fixedTime);
  assert.equal(bracket.length, 7);
  assert.equal(bracket.filter((match) => match.status === "walkover").length, 2);
  assert.equal(bracket.filter((match) => match.status === "cancelled").length, 1);
  assert.equal(generateRoundRobin("t", "c", teamIds, fixedTime).length, 6);
});

test("validates points-to-win and best-of series before accepting a winner", () => {
  assert.equal(validateMatchScores([{ team1Score: 11, team2Score: 10 }], "a", "b", category).valid, false);
  assert.deepEqual(validateMatchScores([{ team1Score: 11, team2Score: 9 }], "a", "b", category), { valid: true, winnerId: "a" });
  const bestOfThree = { ...category, bestOf: 3 };
  assert.deepEqual(validateMatchScores([{ team1Score: 11, team2Score: 6 }, { team1Score: 11, team2Score: 8 }], "a", "b", bestOfThree), { valid: true, winnerId: "a" });
});

test("only confirmed scores advance winners and corrections are audited", () => {
  let database = makeDatabase();
  const firstSemi = database.matches.find((match) => match.round === 0 && match.matchNumber === 1);
  const secondSemi = database.matches.find((match) => match.round === 0 && match.matchNumber === 2);

  database = confirmMatchResult(database, firstSemi.id, [{ team1Score: 11, team2Score: 8 }], "", "Organizer", fixedTime);
  assert.equal(database.matches.find((match) => match.round === 1).team1Id, teamIds[0]);
  database = confirmMatchResult(database, secondSemi.id, [{ team1Score: 7, team2Score: 11 }], "", "Organizer", fixedTime);
  const finalMatch = database.matches.find((match) => match.round === 1);
  assert.equal(finalMatch.status, "ready");
  assert.deepEqual([finalMatch.team1Id, finalMatch.team2Id], [teamIds[0], teamIds[3]]);

  database = confirmMatchResult(database, firstSemi.id, [{ team1Score: 9, team2Score: 11 }], "Score checked against the paper sheet", "Organizer", fixedTime);
  const correctedFinal = database.matches.find((match) => match.round === 1);
  assert.deepEqual([correctedFinal.team1Id, correctedFinal.team2Id], [teamIds[1], teamIds[3]]);
  assert.deepEqual(correctedFinal.scores, []);
  assert.equal(database.resultAudit.length, 3);
  assert.equal(database.resultAudit[2].reason, "Score checked against the paper sheet");
  assert.equal(calculateStandings(database, category.id).find((standing) => standing.teamId === teamIds[1]).won, 1);
});

test("seed database conforms to the validated storage schema", () => {
  const initialDatabase = createInitialDatabase();
  assert.equal(appDatabaseSchema.safeParse(initialDatabase).success, true);
  assert.deepEqual(initialDatabase.players, []);
  assert.deepEqual(initialDatabase.tournaments, []);
  assert.deepEqual(initialDatabase.teams, []);
  assert.deepEqual(initialDatabase.matches, []);
});

test("registers names directly into a tournament division without contact fields", () => {
  const database = makeDatabase();
  database.teams = [];
  database.matches = [];
  database.tournaments[0].categories[0].participants = [];

  const next = registerNamedEntry(database, {
    tournamentId: "tournament-test",
    categoryId: category.id,
    playerNames: ["  Riley   Chen  "],
  });
  const registeredPlayer = next.players[0];
  const registeredTeam = next.teams[0];

  assert.equal(registeredPlayer.firstName, "Riley");
  assert.equal(registeredPlayer.lastName, "Chen");
  assert.equal("email" in registeredPlayer, false);
  assert.equal("phone" in registeredPlayer, false);
  assert.equal(registeredTeam.name, "Riley Chen");
  assert.deepEqual(next.tournaments[0].categories[0].participants, [registeredTeam.id]);
});

test("generates configured pools and seeds elimination from completed pool standings", () => {
  const poolTeamIds = ["pool-a1", "pool-b1", "pool-a2", "pool-b2", "pool-a3", "pool-b3", "pool-a4", "pool-b4"];
  const poolCategory = {
    ...category,
    id: "category-pools",
    format: "round-robin",
    maxParticipants: 8,
    bracketCount: 2,
    teamsPerBracket: 4,
    qualifiersPerBracket: 2,
    participants: poolTeamIds,
  };
  const database = makeDatabase();
  database.tournaments[0].categories = [poolCategory];
  database.teams = poolTeamIds.map((id) => ({ id, tournamentId: "tournament-test", categoryId: poolCategory.id, name: id, playerIds: [`player-${id}`] }));
  database.matches = [];

  const withPools = generateCategoryMatches(database, "tournament-test", poolCategory.id);
  assert.equal(withPools.matches.length, 12);
  assert.equal(withPools.matches.filter((match) => match.poolNumber === 1).length, 6);
  assert.equal(withPools.matches.filter((match) => match.poolNumber === 2).length, 6);
  assert.throws(() => generateCategoryElimination(withPools, "tournament-test", poolCategory.id), /Confirm every pool result/);

  const completedPools = {
    ...withPools,
    matches: withPools.matches.map((match) => ({
      ...match,
      status: "completed",
      winnerId: match.team1Id,
      scores: [{ team1Score: 11, team2Score: 4 }],
    })),
  };
  const withPlayoffs = generateCategoryElimination(completedPools, "tournament-test", poolCategory.id);
  const playoffMatches = withPlayoffs.matches.filter((match) => match.stage === "elimination");
  assert.equal(playoffMatches.length, 3);
  assert.equal(withPlayoffs.matches.filter((match) => match.stage === "round-robin").length, 12);
  assert.equal(new Set(withPlayoffs.matches.map((match) => match.id)).size, withPlayoffs.matches.length);

  const playoffResults = {
    ...withPlayoffs,
    matches: withPlayoffs.matches.map((match) => match.stage === "elimination"
      ? { ...match, status: "completed", winnerId: match.team1Id, scores: [{ team1Score: 11, team2Score: 7 }] }
      : match),
  };
  assert.ok(calculateStandings(playoffResults, poolCategory.id).every((standing) => standing.played === 3));
});

test("removing a registration clears its division draw and only deletes orphaned players", () => {
  const database = makeDatabase();
  database.players = [
    { id: "shared-player", firstName: "Shared", lastName: "Player", createdAt: fixedTime, updatedAt: fixedTime },
    { id: "orphan-player", firstName: "Orphan", lastName: "Player", createdAt: fixedTime, updatedAt: fixedTime },
  ];
  database.teams = [
    { id: "entry-to-remove", tournamentId: "tournament-test", categoryId: category.id, name: "Shared / Orphan", playerIds: ["shared-player", "orphan-player"] },
    { id: "entry-to-keep", tournamentId: "tournament-test", categoryId: category.id, name: "Shared Player", playerIds: ["shared-player"] },
  ];
  database.tournaments[0].categories[0].participants = ["entry-to-remove", "entry-to-keep"];
  database.resultAudit = [{ id: "audit-entry", tournamentId: "tournament-test", categoryId: category.id }];

  const next = removeRegistrationEntry(database, "entry-to-remove");
  assert.deepEqual(next.teams.map((team) => team.id), ["entry-to-keep"]);
  assert.deepEqual(next.tournaments[0].categories[0].participants, ["entry-to-keep"]);
  assert.deepEqual(next.players.map((player) => player.id), ["shared-player"]);
  assert.equal(next.matches.length, 0);
  assert.equal(next.resultAudit.length, 0);
});

test("removing a division cascades its entries but preserves other tournament data", () => {
  const database = makeDatabase();
  const secondCategory = { ...category, id: "category-other", name: "Other Singles", participants: ["other-entry"] };
  database.players = [{ id: "shared-player", firstName: "Shared", lastName: "Player", createdAt: fixedTime, updatedAt: fixedTime }];
  database.teams = [
    { id: "division-entry", tournamentId: "tournament-test", categoryId: category.id, name: "Shared Player", playerIds: ["shared-player"] },
    { id: "other-entry", tournamentId: "tournament-test", categoryId: secondCategory.id, name: "Shared Player", playerIds: ["shared-player"] },
  ];
  database.tournaments[0].categories.push(secondCategory);
  database.tournaments[0].categories[0].participants = ["division-entry"];
  database.matches = database.matches.map((match) => ({ ...match, categoryId: category.id }));
  database.resultAudit = [{ id: "division-audit", tournamentId: "tournament-test", categoryId: category.id }];

  const next = removeTournamentCategory(database, "tournament-test", category.id);
  assert.deepEqual(next.tournaments[0].categories.map((item) => item.id), [secondCategory.id]);
  assert.deepEqual(next.teams.map((team) => team.id), ["other-entry"]);
  assert.equal(next.players[0].id, "shared-player");
  assert.equal(next.matches.length, 0);
  assert.equal(next.resultAudit.length, 0);
});

test("removing a tournament cascades its data but retains players used by another tournament", () => {
  const database = makeDatabase();
  const otherCategory = { ...category, id: "other-category", tournamentId: "other-tournament", participants: ["other-team"] };
  database.players = [
    { id: "shared-player", firstName: "Shared", lastName: "Player", createdAt: fixedTime, updatedAt: fixedTime },
    { id: "tournament-only-player", firstName: "Tournament", lastName: "Only", createdAt: fixedTime, updatedAt: fixedTime },
  ];
  database.teams = [
    { id: "shared-team", tournamentId: "tournament-test", categoryId: category.id, name: "Shared Player", playerIds: ["shared-player"] },
    { id: "tournament-only-team", tournamentId: "tournament-test", categoryId: category.id, name: "Tournament Only", playerIds: ["tournament-only-player"] },
    { id: "other-team", tournamentId: "other-tournament", categoryId: otherCategory.id, name: "Shared Player", playerIds: ["shared-player"] },
  ];
  database.tournaments.push({ ...database.tournaments[0], id: "other-tournament", name: "Other Tournament", categories: [otherCategory] });
  database.resultAudit = [{ id: "removed-audit", tournamentId: "tournament-test", categoryId: category.id }];

  const next = removeTournament(database, "tournament-test");
  assert.deepEqual(next.tournaments.map((item) => item.id), ["other-tournament"]);
  assert.deepEqual(next.teams.map((team) => team.id), ["other-team"]);
  assert.deepEqual(next.players.map((player) => player.id), ["shared-player"]);
  assert.equal(next.matches.length, 0);
  assert.equal(next.resultAudit.length, 0);
});

test("archives and clears only the untouched legacy demo database", () => {
  const legacyDemo = makeLegacyDemoDatabase();
  const storage = new Map([["courtside.database.v1", JSON.stringify(legacyDemo)]]);
  const previousWindow = global.window;
  global.window = {
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  };

  try {
    assert.deepEqual(loadDatabase(), { status: "missing" });
    assert.equal(storage.has("courtside.database.v1"), false);
    assert.equal([...storage.keys()].some((key) => key.startsWith("courtside.database.v1.backup.")), true);
  } finally {
    if (previousWindow === undefined) delete global.window;
    else global.window = previousWindow;
  }
});

test("preserves modified legacy demo data instead of treating it as a default", () => {
  const editedDemo = makeLegacyDemoDatabase();
  editedDemo.matches[0].scores = [{ team1Score: 11, team2Score: 8 }];
  editedDemo.matches[0].status = "completed";
  const storage = new Map([["courtside.database.v1", JSON.stringify(editedDemo)]]);
  const previousWindow = global.window;
  global.window = { localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) } };

  try {
    const loaded = loadDatabase();
    assert.equal(loaded.status, "loaded");
    assert.equal(storage.has("courtside.database.v1"), true);
    assert.equal([...storage.keys()].some((key) => key.includes(".backup.")), false);
  } finally {
    if (previousWindow === undefined) delete global.window;
    else global.window = previousWindow;
  }
});

test("edits tournament details while preserving its ID and divisions", () => {
  const database = makeDatabase();
  const originalCategoryId = database.tournaments[0].categories[0].id;
  const next = updateTournament(database, "tournament-test", {
    name: "Updated Test Open",
    venue: "Court 2",
    startDate: "2026-12-10",
    endDate: "2026-12-11",
    courtCount: 4,
  }, fixedTime);

  assert.equal(next.tournaments[0].id, "tournament-test");
  assert.equal(next.tournaments[0].name, "Updated Test Open");
  assert.equal(next.tournaments[0].venue, "Court 2");
  assert.equal(next.tournaments[0].courtCount, 4);
  assert.equal(next.tournaments[0].categories[0].id, originalCategoryId);
  assert.equal(next.matches.length, database.matches.length);
});

test("edits division labels safely and blocks format changes with an existing draw", () => {
  const database = makeDatabase();
  const originalCategory = database.tournaments[0].categories[0];
  const update = {
    name: "Updated Open",
    type: originalCategory.type,
    gender: originalCategory.gender,
    format: originalCategory.format,
    maxParticipants: 8,
    bracketCount: 1,
    teamsPerBracket: 8,
    qualifiersPerBracket: 0,
    pointsToWin: originalCategory.pointsToWin,
    winByTwo: originalCategory.winByTwo,
    bestOf: originalCategory.bestOf,
  };

  const renamed = updateTournamentCategory(database, "tournament-test", originalCategory.id, update, fixedTime);
  assert.equal(renamed.tournaments[0].categories[0].id, originalCategory.id);
  assert.deepEqual(renamed.tournaments[0].categories[0].participants, teamIds);
  assert.equal(renamed.tournaments[0].categories[0].name, "Updated Open");
  assert.equal(renamed.matches.length, database.matches.length);

  assert.throws(() => updateTournamentCategory(database, "tournament-test", originalCategory.id, { ...update, format: "round-robin" }, fixedTime), /Remove or regenerate/);
});

test("renames registered participants without changing IDs or match links", () => {
  const database = makeDatabase();
  database.players = [
    { id: "player-team-a", firstName: "Jordan", lastName: "Lee", createdAt: fixedTime, updatedAt: fixedTime },
    { id: "player-team-b", firstName: "Morgan", lastName: "Patel", createdAt: fixedTime, updatedAt: fixedTime },
  ];
  database.teams[0].playerIds = ["player-team-a"];
  const entryId = database.teams[0].id;
  const matchIds = database.matches.map((match) => [match.id, match.team1Id, match.team2Id]);

  const next = updateRegistrationEntry(database, entryId, ["Jordan Rivers"]);
  assert.equal(next.teams[0].id, entryId);
  assert.equal(next.teams[0].name, "Jordan Rivers");
  assert.equal(next.players.find((player) => player.id === "player-team-a").lastName, "Rivers");
  assert.deepEqual(next.matches.map((match) => [match.id, match.team1Id, match.team2Id]), matchIds);
});