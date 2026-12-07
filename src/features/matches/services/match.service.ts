import { validateMatchScores } from "@/domain/matches/scoring";
import type { AppDatabase, Match, MatchGameScore, MatchResultAudit } from "@/domain/types";
import { currentTimestamp } from "@/lib/utils";

function propagateWinner(matches: Match[], confirmedMatch: Match, now: string): Match[] {
  const updatedMatches = matches.map((match) => ({ ...match }));
  let source = updatedMatches.find((match) => match.id === confirmedMatch.id);

  while (source?.nextMatchId) {
    const target = updatedMatches.find((match) => match.id === source?.nextMatchId);
    if (!target || !target.previousMatchIds) break;
    const parentA = updatedMatches.find((match) => match.id === target.previousMatchIds?.[0]);
    const parentB = updatedMatches.find((match) => match.id === target.previousMatchIds?.[1]);
    const nextTeam1Id = parentA?.winnerId ?? null;
    const nextTeam2Id = parentB?.winnerId ?? null;
    const changed = target.team1Id !== nextTeam1Id || target.team2Id !== nextTeam2Id;
    if (!changed) break;

    target.team1Id = nextTeam1Id;
    target.team2Id = nextTeam2Id;
    target.scores = [];
    target.winnerId = null;
    target.updatedAt = now;

    if (nextTeam1Id && nextTeam2Id) {
      target.status = "ready";
    } else if (nextTeam1Id || nextTeam2Id) {
      const emptyParent = nextTeam1Id ? parentB : parentA;
      if (emptyParent?.status === "cancelled" || (emptyParent?.status === "walkover" && !emptyParent.winnerId)) {
        target.status = "walkover";
        target.winnerId = nextTeam1Id ?? nextTeam2Id;
      } else {
        target.status = "pending";
      }
    } else if (parentA?.status === "cancelled" && parentB?.status === "cancelled") {
      target.status = "cancelled";
    } else {
      target.status = "pending";
    }
    source = target;
  }

  return updatedMatches;
}

export function confirmMatchResult(
  database: AppDatabase,
  matchId: string,
  scores: MatchGameScore[],
  correctionReason: string,
  organizer: string,
  now = currentTimestamp(),
): AppDatabase {
  const match = database.matches.find((item) => item.id === matchId);
  if (!match) throw new Error("Match not found.");
  if (!match.team1Id || !match.team2Id) throw new Error("Both teams must be assigned before confirming a result.");
  const category = database.tournaments.flatMap((tournament) => tournament.categories).find((item) => item.id === match.categoryId);
  if (!category) throw new Error("Match division not found.");

  const validation = validateMatchScores(scores, match.team1Id, match.team2Id, category);
  if (!validation.valid) throw new Error(validation.message);
  const isCorrection = match.status === "completed";
  if (isCorrection && !correctionReason.trim()) throw new Error("A reason is required when correcting a confirmed result.");

  const confirmedMatch: Match = {
    ...match,
    scores,
    winnerId: validation.winnerId,
    status: "completed",
    updatedAt: now,
  };
  const matches = propagateWinner(
    database.matches.map((item) => item.id === matchId ? confirmedMatch : item),
    confirmedMatch,
    now,
  );
  const auditEntry: MatchResultAudit = {
    id: crypto.randomUUID(),
    tournamentId: match.tournamentId,
    categoryId: match.categoryId,
    matchId,
    previousScores: match.scores,
    confirmedScores: scores,
    previousWinnerId: match.winnerId,
    confirmedWinnerId: validation.winnerId,
    reason: isCorrection ? correctionReason.trim() : "Initial result confirmation",
    organizer: organizer.trim() || "Tournament organizer",
    changedAt: now,
  };

  return {
    ...database,
    matches,
    resultAudit: [...database.resultAudit, auditEntry],
  };
}