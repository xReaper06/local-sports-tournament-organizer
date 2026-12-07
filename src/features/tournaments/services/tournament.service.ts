import type { AppDatabase, Tournament, TournamentCategory, TournamentFormat } from "@/domain/types";
import { removeTeamsAndUnreferencedPlayers } from "@/features/teams/services/team.service";
import { currentTimestamp, toIsoTimestamp } from "@/lib/utils";

export type NewTournamentInput = {
  name: string;
  venue: string;
  startDate: string;
  endDate: string;
  courtCount: number;
  categories: Array<Pick<TournamentCategory, "name" | "type" | "gender" | "format" | "maxParticipants" | "bracketCount" | "teamsPerBracket" | "qualifiersPerBracket" | "pointsToWin" | "winByTwo" | "bestOf">>;
};

export type UpdateTournamentInput = Pick<NewTournamentInput, "name" | "venue" | "startDate" | "endDate" | "courtCount">;

export function createTournament(database: AppDatabase, input: NewTournamentInput, now = currentTimestamp()): AppDatabase {
  if (!input.name.trim() || !input.venue.trim()) throw new Error("Tournament name and venue are required.");
  if (!input.categories.length) throw new Error("Add at least one division.");
  if (!Number.isInteger(input.courtCount) || input.courtCount < 1) throw new Error("Court count must be at least one.");

  input.categories.forEach((category) => {
    if (category.format !== "round-robin") return;
    const bracketCount = category.bracketCount ?? 1;
    const teamsPerBracket = category.teamsPerBracket ?? category.maxParticipants ?? 16;
    const qualifiersPerBracket = category.qualifiersPerBracket ?? 0;
    if (!Number.isInteger(bracketCount) || bracketCount < 1) throw new Error("Bracket count must be at least one.");
    if (!Number.isInteger(teamsPerBracket) || teamsPerBracket < 2) throw new Error("Each round-robin bracket needs at least two entries.");
    if (!Number.isInteger(qualifiersPerBracket) || qualifiersPerBracket < 0 || qualifiersPerBracket > teamsPerBracket) {
      throw new Error("Qualifiers per bracket must be between zero and the bracket size.");
    }
    if (qualifiersPerBracket > 0 && qualifiersPerBracket * bracketCount < 2) {
      throw new Error("At least two entries must qualify for elimination.");
    }
    const totalPoolCapacity = bracketCount * teamsPerBracket;
    if (category.maxParticipants && category.maxParticipants > totalPoolCapacity) {
      throw new Error("The division entry limit cannot exceed the configured bracket capacity.");
    }
  });

  const id = crypto.randomUUID();
  const categories = input.categories.map((category) => {
    const bracketCount = category.format === "round-robin" ? category.bracketCount ?? 1 : 1;
    const teamsPerBracket = category.teamsPerBracket ?? category.maxParticipants;
    return {
      ...category,
      bracketCount,
      ...(teamsPerBracket ? { teamsPerBracket } : {}),
      ...(category.format === "round-robin" ? { maxParticipants: category.maxParticipants ?? bracketCount * (teamsPerBracket ?? 16) } : {}),
      id: crypto.randomUUID(),
      tournamentId: id,
      participants: [],
    };
  });
  const tournament: Tournament = {
    id,
    name: input.name.trim(),
    venue: input.venue.trim(),
    startDate: toIsoTimestamp(input.startDate),
    endDate: toIsoTimestamp(input.endDate),
    status: "draft",
    categories,
    courtCount: input.courtCount,
    createdAt: now,
    updatedAt: now,
  };
  return { ...database, tournaments: [...database.tournaments, tournament] };
}

export function addTournamentCategory(
  database: AppDatabase,
  tournamentId: string,
  input: Omit<NewTournamentInput["categories"][number], "format"> & { format: TournamentFormat },
  now = currentTimestamp(),
): AppDatabase {
  const tournament = database.tournaments.find((item) => item.id === tournamentId);
  if (!tournament) throw new Error("Tournament not found.");
  const category: TournamentCategory = {
    ...input,
    id: crypto.randomUUID(),
    tournamentId,
    participants: [],
  };
  return {
    ...database,
    tournaments: database.tournaments.map((item) => item.id === tournamentId
      ? { ...item, categories: [...item.categories, category], updatedAt: now }
      : item),
  };
}

export function removeTournamentCategory(database: AppDatabase, tournamentId: string, categoryId: string): AppDatabase {
  const tournament = database.tournaments.find((item) => item.id === tournamentId);
  if (!tournament) throw new Error("Tournament not found.");
  if (!tournament.categories.some((category) => category.id === categoryId)) throw new Error("Tournament division not found.");

  const removedTeamIds = new Set(database.teams.filter((team) => team.categoryId === categoryId).map((team) => team.id));
  const { teams, players } = removeTeamsAndUnreferencedPlayers(database, removedTeamIds);
  const now = currentTimestamp();
  return {
    ...database,
    players,
    teams,
    matches: database.matches.filter((match) => match.categoryId !== categoryId),
    resultAudit: database.resultAudit.filter((entry) => entry.categoryId !== categoryId),
    tournaments: database.tournaments.map((item) => item.id !== tournamentId ? item : {
      ...item,
      categories: item.categories.filter((category) => category.id !== categoryId),
      updatedAt: now,
    }),
  };
}

export function removeTournament(database: AppDatabase, tournamentId: string): AppDatabase {
  if (!database.tournaments.some((item) => item.id === tournamentId)) throw new Error("Tournament not found.");
  const removedTeamIds = new Set(database.teams.filter((team) => team.tournamentId === tournamentId).map((team) => team.id));
  const { teams, players } = removeTeamsAndUnreferencedPlayers(database, removedTeamIds);
  return {
    ...database,
    players,
    teams,
    tournaments: database.tournaments.filter((item) => item.id !== tournamentId),
    matches: database.matches.filter((match) => match.tournamentId !== tournamentId),
    resultAudit: database.resultAudit.filter((entry) => entry.tournamentId !== tournamentId),
  };
}

export function updateTournament(database: AppDatabase, tournamentId: string, input: UpdateTournamentInput, now = currentTimestamp()): AppDatabase {
  if (!input.name.trim() || !input.venue.trim()) throw new Error("Tournament name and venue are required.");
  if (!Number.isInteger(input.courtCount) || input.courtCount < 1) throw new Error("Court count must be at least one.");
  if (!database.tournaments.some((tournament) => tournament.id === tournamentId)) throw new Error("Tournament not found.");

  const startDate = toIsoTimestamp(input.startDate);
  const endDate = toIsoTimestamp(input.endDate);
  if (endDate < startDate) throw new Error("End date cannot be before the start date.");

  return {
    ...database,
    tournaments: database.tournaments.map((tournament) => tournament.id !== tournamentId ? tournament : {
      ...tournament,
      name: input.name.trim(),
      venue: input.venue.trim(),
      startDate,
      endDate,
      courtCount: input.courtCount,
      updatedAt: now,
    }),
  };
}

export function updateTournamentCategory(
  database: AppDatabase,
  tournamentId: string,
  categoryId: string,
  input: NewTournamentInput["categories"][number],
  now = currentTimestamp(),
): AppDatabase {
  const tournament = database.tournaments.find((item) => item.id === tournamentId);
  const category = tournament?.categories.find((item) => item.id === categoryId);
  if (!tournament || !category) throw new Error("Tournament division not found.");
  if (!input.name.trim()) throw new Error("Division name is required.");
  if (input.type !== category.type && category.participants.length > 0) {
    throw new Error("Remove this division's participants before changing singles or doubles format.");
  }
  if (input.maxParticipants && input.maxParticipants < category.participants.length) {
    throw new Error("Entry limit cannot be lower than the current participant count.");
  }

  if (input.format === "round-robin") {
    const bracketCount = input.bracketCount ?? 1;
    const teamsPerBracket = input.teamsPerBracket ?? input.maxParticipants ?? 16;
    const qualifiersPerBracket = input.qualifiersPerBracket ?? 0;
    if (!Number.isInteger(bracketCount) || bracketCount < 1) throw new Error("Bracket count must be at least one.");
    if (!Number.isInteger(teamsPerBracket) || teamsPerBracket < 2) throw new Error("Each round-robin bracket needs at least two entries.");
    if (!Number.isInteger(qualifiersPerBracket) || qualifiersPerBracket < 0 || qualifiersPerBracket > teamsPerBracket) {
      throw new Error("Qualifiers per bracket must be between zero and the bracket size.");
    }
    if ((input.maxParticipants ?? bracketCount * teamsPerBracket) > bracketCount * teamsPerBracket) {
      throw new Error("The division entry limit cannot exceed the configured bracket capacity.");
    }
  }

  const rulesChanged = input.type !== category.type ||
    input.format !== category.format ||
    input.pointsToWin !== category.pointsToWin ||
    input.winByTwo !== category.winByTwo ||
    input.bestOf !== category.bestOf ||
    ((input.format === "round-robin" || category.format === "round-robin") && (
      (input.bracketCount ?? 1) !== (category.bracketCount ?? 1) ||
      (input.teamsPerBracket ?? input.maxParticipants ?? 16) !== (category.teamsPerBracket ?? category.maxParticipants ?? 16) ||
      (input.qualifiersPerBracket ?? 0) !== (category.qualifiersPerBracket ?? 0)
    ));
  if (rulesChanged && database.matches.some((match) => match.categoryId === categoryId)) {
    throw new Error("Remove or regenerate this division's draw before changing its format, scoring, or bracket rules.");
  }

  return {
    ...database,
    tournaments: database.tournaments.map((item) => item.id !== tournamentId ? item : {
      ...item,
      updatedAt: now,
      categories: item.categories.map((division) => division.id !== categoryId ? division : {
        ...division,
        ...input,
        name: input.name.trim(),
        bracketCount: input.format === "round-robin" ? input.bracketCount ?? 1 : 1,
        maxParticipants: input.format === "round-robin"
          ? input.maxParticipants ?? (input.bracketCount ?? 1) * (input.teamsPerBracket ?? 16)
          : input.maxParticipants,
        participants: division.participants,
      }),
    }),
  };
}