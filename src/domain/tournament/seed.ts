import type { AppDatabase } from "@/domain/types";

export function createInitialDatabase(): AppDatabase {
  return {
    version: 1,
    players: [],
    tournaments: [],
    teams: [],
    matches: [],
    resultAudit: [],
    settings: {
      organizationName: "Riverside Club",
      defaultPointsToWin: 11,
      defaultCourtCount: 8,
    },
  };
}