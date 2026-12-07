import { calculateStandings } from "@/domain/standings/calculate";
import { generateMatches, generateRoundRobinPools, generateSingleElimination } from "@/domain/tournament/bracket";
import type { AppDatabase } from "@/domain/types";
import { currentTimestamp } from "@/lib/utils";

export function generateCategoryMatches(database: AppDatabase, tournamentId: string, categoryId: string): AppDatabase {
  const tournament = database.tournaments.find((item) => item.id === tournamentId);
  const category = tournament?.categories.find((item) => item.id === categoryId);
  if (!category) throw new Error("Tournament division not found.");
  if (category.participants.length < 2) throw new Error("Add at least two teams before generating matches.");
  if (category.format === "double-elimination") throw new Error("Double-elimination scheduling is not implemented yet.");

  const matches = category.format === "round-robin"
    ? generateRoundRobinPools(tournamentId, categoryId, category.participants, category.bracketCount ?? 1)
    : generateMatches(tournamentId, categoryId, category.participants, category.format);
  return {
    ...database,
    matches: [...database.matches.filter((match) => match.categoryId !== categoryId), ...matches],
  };
}

export function generateCategoryElimination(database: AppDatabase, tournamentId: string, categoryId: string): AppDatabase {
  const tournament = database.tournaments.find((item) => item.id === tournamentId);
  const category = tournament?.categories.find((item) => item.id === categoryId);
  if (!category) throw new Error("Tournament division not found.");
  if (category.format !== "round-robin") throw new Error("Elimination playoffs can only follow round-robin divisions.");

  const bracketCount = category.bracketCount ?? 1;
  const teamsPerBracket = category.teamsPerBracket ?? category.maxParticipants ?? category.participants.length;
  const qualifiersPerBracket = category.qualifiersPerBracket ?? 0;
  if (qualifiersPerBracket < 1) throw new Error("Set at least one qualifier per bracket when creating the division.");
  if (qualifiersPerBracket > teamsPerBracket) throw new Error("Qualifiers per bracket cannot exceed teams per bracket.");
  if (qualifiersPerBracket * bracketCount < 2) throw new Error("At least two teams must qualify for elimination.");

  const groupMatches = database.matches.filter((match) => match.categoryId === categoryId && (match.stage === "round-robin" || match.stage === undefined));
  if (!groupMatches.length) throw new Error("Generate round-robin fixtures before creating the elimination bracket.");
  if (groupMatches.some((match) => match.status !== "completed" && !(match.status === "walkover" && match.winnerId))) {
    throw new Error("Confirm every pool result before generating the elimination bracket.");
  }

  const pools = Array.from({ length: bracketCount }, (_, poolIndex) =>
    category.participants.filter((_, participantIndex) => participantIndex % bracketCount === poolIndex),
  );
  const qualifiersByPool = pools.map((pool) => {
    if (pool.length < qualifiersPerBracket) throw new Error("A bracket has fewer entries than its configured qualifier count.");
    return calculateStandings(database, categoryId, pool).slice(0, qualifiersPerBracket).map((standing) => standing.teamId);
  });
  const qualifiers = qualifiersByPool.flatMap((poolQualifiers) => poolQualifiers);
  const generated = generateSingleElimination(tournamentId, categoryId, qualifiers, currentTimestamp());
  const idMap = new Map(generated.map((match) => [match.id, `${match.id}-playoff`]));
  const playoffMatches = generated.map((match) => ({
    ...match,
    id: idMap.get(match.id) ?? match.id,
    nextMatchId: match.nextMatchId ? idMap.get(match.nextMatchId) : undefined,
    previousMatchIds: match.previousMatchIds?.map((id) => id ? idMap.get(id) ?? id : null) as [string | null, string | null] | undefined,
    stage: "elimination" as const,
  }));

  return {
    ...database,
    matches: [...database.matches.filter((match) => match.categoryId !== categoryId || match.stage !== "elimination"), ...playoffMatches],
  };
}