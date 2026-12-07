import type { MatchGameScore, TournamentCategory } from "@/domain/types";

export type MatchResultValidation =
  | { valid: true; winnerId: string }
  | { valid: false; message: string };

export function validateMatchScores(
  scores: MatchGameScore[],
  team1Id: string,
  team2Id: string,
  category: TournamentCategory,
): MatchResultValidation {
  if (!scores.length) return { valid: false, message: "Enter at least one game score." };
  const winsNeeded = Math.ceil(category.bestOf / 2);
  let team1Wins = 0;
  let team2Wins = 0;

  for (const [index, score] of scores.entries()) {
    if (!Number.isInteger(score.team1Score) || !Number.isInteger(score.team2Score) || score.team1Score < 0 || score.team2Score < 0) {
      return { valid: false, message: `Game ${index + 1} scores must be non-negative whole numbers.` };
    }
    if (score.team1Score === score.team2Score) return { valid: false, message: `Game ${index + 1} cannot end in a tie.` };

    const highScore = Math.max(score.team1Score, score.team2Score);
    const pointDifference = Math.abs(score.team1Score - score.team2Score);
    if (highScore < category.pointsToWin || (category.winByTwo && pointDifference < 2)) {
      return { valid: false, message: `Game ${index + 1} must reach ${category.pointsToWin}${category.winByTwo ? " and win by 2" : ""}.` };
    }

    if (score.team1Score > score.team2Score) team1Wins += 1;
    else team2Wins += 1;

    if (team1Wins === winsNeeded || team2Wins === winsNeeded) {
      if (index !== scores.length - 1) return { valid: false, message: "Remove games entered after the match was decided." };
      return { valid: true, winnerId: team1Wins === winsNeeded ? team1Id : team2Id };
    }
  }

  if (scores.length >= category.bestOf) return { valid: false, message: "The entered games do not decide a winner." };
  return { valid: false, message: `Enter enough games to reach ${winsNeeded} game wins.` };
}