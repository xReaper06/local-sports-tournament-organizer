export type ID = string;

export type TournamentStatus =
  | "draft"
  | "registration"
  | "ongoing"
  | "completed"
  | "cancelled";

export type TournamentFormat =
  | "round-robin"
  | "single-elimination"
  | "double-elimination";

export type CategoryType = "singles" | "doubles";

export type GenderCategory = "mens" | "womens" | "mixed" | "open";

export interface Player {
  id: ID;
  firstName: string;
  lastName: string;
  createdAt: string;
  updatedAt: string;
}

export interface Tournament {
  id: ID;
  name: string;
  description?: string;
  venue: string;
  startDate: string;
  endDate: string;
  status: TournamentStatus;
  categories: TournamentCategory[];
  courtCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TournamentCategory {
  id: ID;
  tournamentId: ID;
  name: string;
  type: CategoryType;
  gender: GenderCategory;
  format: TournamentFormat;
  maxParticipants?: number;
  bracketCount?: number;
  teamsPerBracket?: number;
  qualifiersPerBracket?: number;
  pointsToWin: number;
  winByTwo: boolean;
  bestOf: 1 | 3;
  participants: ID[];
}

export interface Team {
  id: ID;
  tournamentId: ID;
  categoryId: ID;
  name: string;
  playerIds: ID[];
  seed?: number;
}

export interface MatchGameScore {
  team1Score: number;
  team2Score: number;
}

export type MatchStatus =
  | "pending"
  | "ready"
  | "in-progress"
  | "completed"
  | "walkover"
  | "cancelled";

export interface Match {
  id: ID;
  tournamentId: ID;
  categoryId: ID;
  round: number;
  matchNumber: number;
  team1Id: ID | null;
  team2Id: ID | null;
  courtNumber?: number;
  scheduledAt?: string;
  scores: MatchGameScore[];
  winnerId: ID | null;
  status: MatchStatus;
  nextMatchId?: ID;
  nextMatchSlot?: "team1" | "team2";
  previousMatchIds?: [ID | null, ID | null];
  bracketType?: "winners" | "losers" | "final";
  stage?: "round-robin" | "elimination";
  poolNumber?: number;
  createdAt: string;
  updatedAt: string;
}

export interface MatchResultAudit {
  id: ID;
  tournamentId: ID;
  categoryId: ID;
  matchId: ID;
  previousScores: MatchGameScore[];
  confirmedScores: MatchGameScore[];
  previousWinnerId: ID | null;
  confirmedWinnerId: ID;
  reason: string;
  organizer: string;
  changedAt: string;
}

export interface AppSettings {
  organizationName: string;
  defaultPointsToWin: number;
  defaultCourtCount: number;
}

export interface AppDatabase {
  version: number;
  players: Player[];
  tournaments: Tournament[];
  teams: Team[];
  matches: Match[];
  resultAudit: MatchResultAudit[];
  settings: AppSettings;
}

export interface Standing {
  teamId: ID;
  teamName: string;
  played: number;
  won: number;
  lost: number;
  pointsFor: number;
  pointsAgainst: number;
  tablePoints: number;
}