import { z } from "zod";

const idSchema = z.string().min(1);

const playerSchema = z.object({
  id: idSchema,
  firstName: z.string().min(1),
  lastName: z.string(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

const categorySchema = z.object({
  id: idSchema,
  tournamentId: idSchema,
  name: z.string().min(1),
  type: z.enum(["singles", "doubles"]),
  gender: z.enum(["mens", "womens", "mixed", "open"]),
  format: z.enum(["round-robin", "single-elimination", "double-elimination"]),
  maxParticipants: z.number().int().positive().optional(),
  bracketCount: z.number().int().positive().optional(),
  teamsPerBracket: z.number().int().positive().optional(),
  qualifiersPerBracket: z.number().int().nonnegative().optional(),
  pointsToWin: z.number().int().positive(),
  winByTwo: z.boolean(),
  bestOf: z.union([z.literal(1), z.literal(3)]),
  participants: z.array(idSchema),
});

const tournamentSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  description: z.string().optional(),
  venue: z.string().min(1),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  status: z.enum(["draft", "registration", "ongoing", "completed", "cancelled"]),
  categories: z.array(categorySchema),
  courtCount: z.number().int().positive(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

const teamSchema = z.object({
  id: idSchema,
  tournamentId: idSchema,
  categoryId: idSchema,
  name: z.string().min(1),
  playerIds: z.array(idSchema).min(1),
  seed: z.number().int().positive().optional(),
});

const gameScoreSchema = z.object({
  team1Score: z.number().int().nonnegative(),
  team2Score: z.number().int().nonnegative(),
});

const matchSchema = z.object({
  id: idSchema,
  tournamentId: idSchema,
  categoryId: idSchema,
  round: z.number().int().nonnegative(),
  matchNumber: z.number().int().positive(),
  team1Id: idSchema.nullable(),
  team2Id: idSchema.nullable(),
  courtNumber: z.number().int().positive().optional(),
  scheduledAt: z.string().datetime().optional(),
  scores: z.array(gameScoreSchema),
  winnerId: idSchema.nullable(),
  status: z.enum(["pending", "ready", "in-progress", "completed", "walkover", "cancelled"]),
  nextMatchId: idSchema.optional(),
  nextMatchSlot: z.enum(["team1", "team2"]).optional(),
  previousMatchIds: z.tuple([idSchema.nullable(), idSchema.nullable()]).optional(),
  bracketType: z.enum(["winners", "losers", "final"]).optional(),
  stage: z.enum(["round-robin", "elimination"]).optional(),
  poolNumber: z.number().int().positive().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

const resultAuditSchema = z.object({
  id: idSchema,
  tournamentId: idSchema,
  categoryId: idSchema,
  matchId: idSchema,
  previousScores: z.array(gameScoreSchema),
  confirmedScores: z.array(gameScoreSchema).min(1),
  previousWinnerId: idSchema.nullable(),
  confirmedWinnerId: idSchema,
  reason: z.string().min(1),
  organizer: z.string().min(1),
  changedAt: z.string().datetime(),
});

export const appDatabaseSchema = z.object({
  version: z.literal(1),
  players: z.array(playerSchema),
  tournaments: z.array(tournamentSchema),
  teams: z.array(teamSchema),
  matches: z.array(matchSchema),
  resultAudit: z.array(resultAuditSchema),
  settings: z.object({
    organizationName: z.string().min(1),
    defaultPointsToWin: z.number().int().positive(),
    defaultCourtCount: z.number().int().positive(),
  }),
});