import type { AppDatabase, Team } from "@/domain/types";
import { addPlayer } from "@/features/players/services/player.service";
import { currentTimestamp } from "@/lib/utils";

export type NamedEntryInput = {
  tournamentId: string;
  categoryId: string;
  playerNames: string[];
};

export function removeTeamsAndUnreferencedPlayers(database: AppDatabase, removedTeamIds: Set<string>) {
  const teams = database.teams.filter((team) => !removedTeamIds.has(team.id));
  const stillUsedPlayerIds = new Set(teams.flatMap((team) => team.playerIds));
  const removedPlayerIds = new Set(database.teams.filter((team) => removedTeamIds.has(team.id)).flatMap((team) => team.playerIds));
  const players = database.players.filter((player) => !removedPlayerIds.has(player.id) || stillUsedPlayerIds.has(player.id));
  return { teams, players };
}

export function removeRegistrationEntry(database: AppDatabase, teamId: string): AppDatabase {
  const team = database.teams.find((item) => item.id === teamId);
  if (!team) throw new Error("Registration entry not found.");
  const tournament = database.tournaments.find((item) => item.id === team.tournamentId);
  if (!tournament?.categories.some((category) => category.id === team.categoryId)) {
    throw new Error("Tournament division not found.");
  }

  const { teams, players } = removeTeamsAndUnreferencedPlayers(database, new Set([teamId]));
  return {
    ...database,
    players,
    teams,
    matches: database.matches.filter((match) => match.categoryId !== team.categoryId),
    resultAudit: database.resultAudit.filter((entry) => entry.categoryId !== team.categoryId),
    tournaments: database.tournaments.map((item) => item.id !== team.tournamentId ? item : {
      ...item,
      updatedAt: currentTimestamp(),
      categories: item.categories.map((category) => category.id !== team.categoryId ? category : {
        ...category,
        participants: category.participants.filter((participantId) => participantId !== teamId),
      }),
    }),
  };
}

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

export function registerNamedEntry(database: AppDatabase, input: NamedEntryInput): AppDatabase {
  const tournament = database.tournaments.find((item) => item.id === input.tournamentId);
  const category = tournament?.categories.find((item) => item.id === input.categoryId);
  if (!category) throw new Error("Tournament division not found.");

  const requiredPlayers = category.type === "singles" ? 1 : 2;
  const names = input.playerNames.map((name) => name.trim().replace(/\s+/g, " "));
  if (names.length !== requiredPlayers || names.some((name) => !name)) {
    throw new Error(`Enter ${requiredPlayers === 1 ? "a player name" : "both player names"}.`);
  }
  if (new Set(names.map(normalizeName)).size !== names.length) {
    throw new Error("A doubles entry needs two different players.");
  }

  let nextDatabase = database;
  const players = names.map((name) => {
    const existing = nextDatabase.players.find((player) => normalizeName(`${player.firstName} ${player.lastName}`) === normalizeName(name));
    if (existing) return existing;

    nextDatabase = addPlayer(nextDatabase, { name });
    return nextDatabase.players[nextDatabase.players.length - 1];
  });
  const teamName = names.join(" / ");

  return registerTeam(nextDatabase, {
    tournamentId: input.tournamentId,
    categoryId: input.categoryId,
    name: teamName,
    playerIds: players.map((player) => player.id),
  });
}

export function registerTeam(
  database: AppDatabase,
  input: Pick<Team, "tournamentId" | "categoryId" | "name" | "playerIds">,
): AppDatabase {
  const tournament = database.tournaments.find((item) => item.id === input.tournamentId);
  const category = tournament?.categories.find((item) => item.id === input.categoryId);
  if (!category) throw new Error("Tournament division not found.");
  if (!input.name.trim()) throw new Error("Enter a team name.");
  const requiredPlayers = category.type === "singles" ? 1 : 2;
  if (input.playerIds.length !== requiredPlayers) throw new Error(`This division requires ${requiredPlayers} player${requiredPlayers === 1 ? "" : "s"} per team.`);
  if (input.playerIds.some((id) => !database.players.some((player) => player.id === id))) throw new Error("One or more selected players do not exist.");
  if (input.playerIds.some((id) => database.teams.some((team) => team.categoryId === category.id && team.playerIds.includes(id)))) {
    throw new Error("A selected player is already registered in this division.");
  }
  if (category.maxParticipants && category.participants.length >= category.maxParticipants) throw new Error("This division has reached its participant limit.");

  const team: Team = { ...input, id: crypto.randomUUID(), name: input.name.trim(), seed: category.participants.length + 1 };
  return {
    ...database,
    teams: [...database.teams, team],
    tournaments: database.tournaments.map((item) => item.id !== input.tournamentId ? item : {
      ...item,
      updatedAt: currentTimestamp(),
      categories: item.categories.map((division) => division.id === input.categoryId
        ? { ...division, participants: [...division.participants, team.id] }
        : division),
    }),
  };
}

export function updateRegistrationEntry(database: AppDatabase, teamId: string, playerNames: string[]): AppDatabase {
  const team = database.teams.find((item) => item.id === teamId);
  if (!team) throw new Error("Registration entry not found.");
  const tournament = database.tournaments.find((item) => item.id === team.tournamentId);
  const category = tournament?.categories.find((item) => item.id === team.categoryId);
  if (!category) throw new Error("Tournament division not found.");

  const names = playerNames.map((name) => name.trim().replace(/\s+/g, " "));
  const requiredPlayers = category.type === "singles" ? 1 : 2;
  if (names.length !== requiredPlayers || names.some((name) => !name)) {
    throw new Error(`Enter ${requiredPlayers === 1 ? "a player name" : "both player names"}.`);
  }
  const normalizedNames = names.map(normalizeName);
  if (new Set(normalizedNames).size !== normalizedNames.length) throw new Error("A doubles entry needs two different players.");

  const existingPlayers = team.playerIds.map((playerId) => database.players.find((player) => player.id === playerId));
  if (existingPlayers.some((player) => !player)) throw new Error("This entry has a missing player record.");
  const currentPlayerIds = new Set(team.playerIds);
  const renamedPlayers = names.map((name, index) => {
    const player = existingPlayers[index]!;
    if (database.players.some((other) => !currentPlayerIds.has(other.id) && normalizeName(`${other.firstName} ${other.lastName}`) === normalizedNames[index])) {
      throw new Error(`${name} already exists as another player record.`);
    }
    const [firstName, ...lastParts] = name.split(" ");
    return { ...player, firstName, lastName: lastParts.join(" "), updatedAt: currentTimestamp() };
  });
  const nextNamesById = new Map(renamedPlayers.map((player) => [player.id, `${player.firstName} ${player.lastName}`.trim()]));
  if (database.teams.some((other) => other.id !== teamId && other.categoryId === category.id && other.playerIds.some((playerId) => renamedPlayers.some((player) => player.id === playerId)))) {
    throw new Error("A participant is already registered elsewhere in this division.");
  }
  const playerNamesById = new Map(database.players.map((player) => [player.id, `${player.firstName} ${player.lastName}`.trim()]));
  renamedPlayers.forEach((player) => playerNamesById.set(player.id, `${player.firstName} ${player.lastName}`.trim()));

  return {
    ...database,
    players: database.players.map((player) => nextNamesById.has(player.id) ? renamedPlayers.find((renamed) => renamed.id === player.id)! : player),
    teams: database.teams.map((item) => item.playerIds.some((playerId) => nextNamesById.has(playerId))
      ? { ...item, name: item.playerIds.map((playerId) => playerNamesById.get(playerId) ?? "").join(" / ") }
      : item),
  };
}