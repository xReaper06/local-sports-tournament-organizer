import type { ID, Match, TournamentFormat } from "@/domain/types";
import { currentTimestamp } from "@/lib/utils";

function createMatch(
  tournamentId: ID,
  categoryId: ID,
  round: number,
  matchNumber: number,
  createdAt: string,
): Match {
  return {
    id: `${tournamentId}-${categoryId}-r${round}-m${matchNumber}`,
    tournamentId,
    categoryId,
    round,
    matchNumber,
    team1Id: null,
    team2Id: null,
    scores: [],
    winnerId: null,
    status: "pending",
    createdAt,
    updatedAt: createdAt,
  };
}

export function generateSingleElimination(
  tournamentId: ID,
  categoryId: ID,
  teamIds: ID[],
  createdAt = currentTimestamp(),
): Match[] {
  if (teamIds.length < 2) return [];

  let bracketSize = 1;
  while (bracketSize < teamIds.length) bracketSize *= 2;
  const roundCount = Math.log2(bracketSize);
  const matches: Match[] = [];

  for (let round = 0; round < roundCount; round += 1) {
    const roundSize = bracketSize / 2 ** (round + 1);
    for (let matchNumber = 1; matchNumber <= roundSize; matchNumber += 1) {
      matches.push(createMatch(tournamentId, categoryId, round, matchNumber, createdAt));
    }
  }

  const matchAt = (round: number, matchNumber: number) => matches.find((match) => match.round === round && match.matchNumber === matchNumber);
  const firstRound = matches.filter((match) => match.round === 0);
  firstRound.forEach((match) => {
    const firstTeam = teamIds[(match.matchNumber - 1) * 2] ?? null;
    const secondTeam = teamIds[(match.matchNumber - 1) * 2 + 1] ?? null;
    match.team1Id = firstTeam;
    match.team2Id = secondTeam;
    if (firstTeam && secondTeam) {
      match.status = "ready";
    } else if (firstTeam || secondTeam) {
      match.status = "walkover";
      match.winnerId = firstTeam ?? secondTeam;
    } else {
      match.status = "cancelled";
    }
  });

  for (let round = 1; round < roundCount; round += 1) {
    const currentRound = matches.filter((match) => match.round === round);
    currentRound.forEach((match) => {
      const previousMatch1 = matchAt(round - 1, (match.matchNumber - 1) * 2 + 1);
      const previousMatch2 = matchAt(round - 1, (match.matchNumber - 1) * 2 + 2);
      match.previousMatchIds = [previousMatch1?.id ?? null, previousMatch2?.id ?? null];
      match.team1Id = previousMatch1?.winnerId ?? null;
      match.team2Id = previousMatch2?.winnerId ?? null;

      if (match.team1Id && match.team2Id) {
        match.status = "ready";
      } else if (match.team1Id || match.team2Id) {
        const otherPrevious = match.team1Id ? previousMatch2 : previousMatch1;
        if (otherPrevious?.status === "cancelled" || (otherPrevious?.status === "walkover" && !otherPrevious.winnerId)) {
          match.status = "walkover";
          match.winnerId = match.team1Id ?? match.team2Id;
        }
      } else if (previousMatch1?.status === "cancelled" && previousMatch2?.status === "cancelled") {
        match.status = "cancelled";
      }
    });
  }

  matches.forEach((match) => {
    if (match.round >= roundCount - 1) return;
    match.nextMatchId = matchAt(match.round + 1, Math.ceil(match.matchNumber / 2))?.id;
    match.nextMatchSlot = match.matchNumber % 2 === 1 ? "team1" : "team2";
  });

  return matches;
}

export function generateRoundRobin(
  tournamentId: ID,
  categoryId: ID,
  teamIds: ID[],
  createdAt = currentTimestamp(),
): Match[] {
  const matches: Match[] = [];
  for (let first = 0; first < teamIds.length; first += 1) {
    for (let second = first + 1; second < teamIds.length; second += 1) {
      const match = createMatch(tournamentId, categoryId, 0, matches.length + 1, createdAt);
      match.team1Id = teamIds[first];
      match.team2Id = teamIds[second];
      match.status = "ready";
      matches.push(match);
    }
  }
  return matches;
}

export function generateRoundRobinPools(
  tournamentId: ID,
  categoryId: ID,
  teamIds: ID[],
  bracketCount: number,
  createdAt = currentTimestamp(),
): Match[] {
  if (!Number.isInteger(bracketCount) || bracketCount < 1) throw new Error("Bracket count must be at least one.");
  if (teamIds.length < bracketCount * 2) throw new Error("Register at least two teams in each bracket before generating fixtures.");

  const pools = Array.from({ length: bracketCount }, () => [] as ID[]);
  teamIds.forEach((teamId, index) => pools[index % bracketCount].push(teamId));

  return pools.flatMap((poolTeamIds, poolIndex) => generateRoundRobin(
    tournamentId,
    categoryId,
    poolTeamIds,
    createdAt,
  ).map((match, matchIndex) => ({
    ...match,
    id: `${tournamentId}-${categoryId}-pool-${poolIndex + 1}-m${matchIndex + 1}`,
    matchNumber: matchIndex + 1,
    stage: "round-robin" as const,
    poolNumber: poolIndex + 1,
  })));
}

export function generateMatches(
  tournamentId: ID,
  categoryId: ID,
  teamIds: ID[],
  format: TournamentFormat,
  createdAt?: string,
): Match[] {
  if (format === "round-robin") return generateRoundRobin(tournamentId, categoryId, teamIds, createdAt);
  if (format === "single-elimination") return generateSingleElimination(tournamentId, categoryId, teamIds, createdAt);
  throw new Error("Double-elimination generation is not available yet.");
}