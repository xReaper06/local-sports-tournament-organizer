import type { AppDatabase } from "@/domain/types";
import { appDatabaseSchema } from "@/lib/validations/database.schema";
import { APP_DATABASE_KEY, APP_DATABASE_VERSION, type DatabaseLoadResult, type DatabaseSaveResult } from "@/lib/storage/storage.types";

export function loadDatabase(): DatabaseLoadResult {
  let serialized: string | null;
  try {
    serialized = window.localStorage.getItem(APP_DATABASE_KEY);
  } catch {
    return { status: "invalid", message: "Browser storage could not be read. Existing data was left untouched." };
  }
  if (serialized === null) return { status: "missing" };

  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    return { status: "invalid", message: "Saved data is not valid JSON. The original data was left untouched." };
  }

  if (typeof value !== "object" || value === null || !("version" in value)) {
    return { status: "invalid", message: "Saved data has no database version. The original data was left untouched." };
  }

  const version = (value as { version: unknown }).version;
  if (version !== APP_DATABASE_VERSION) {
    return { status: "unsupported-version", version: typeof version === "number" ? version : -1 };
  }

  const parsed = appDatabaseSchema.safeParse(value);
  if (!parsed.success) {
    return { status: "invalid", message: "Saved data does not match the current schema. The original data was left untouched." };
  }

  if (isUntouchedDemoDatabase(parsed.data)) {
    try {
      archiveAndRemoveDatabase();
      return { status: "missing" };
    } catch {
      return { status: "invalid", message: "The old demo data could not be archived safely. It was left untouched." };
    }
  }

  return { status: "loaded", database: parsed.data };
}

function isUntouchedDemoDatabase(database: AppDatabase): boolean {
  const demoNames = ["Jordan Lee", "Morgan Patel", "Casey Rivera", "Sam Bennett", "Taylor Brooks", "Avery Kim", "Drew Carter", "Jamie Ellis"];
  const tournament = database.tournaments[0];
  const category = tournament?.categories[0];
  if (
    database.version !== APP_DATABASE_VERSION ||
    database.tournaments.length !== 1 ||
    database.players.length !== demoNames.length ||
    database.teams.length !== demoNames.length ||
    database.matches.length !== 7 ||
    database.resultAudit.length !== 0 ||
    database.settings.organizationName !== "Riverside Club" ||
    database.settings.defaultPointsToWin !== 11 ||
    database.settings.defaultCourtCount !== 8 ||
    !tournament ||
    tournament.id !== "tournament-winter-rally" ||
    tournament.name !== "Winter Rally Open" ||
    tournament.venue !== "Riverside Courts" ||
    tournament.startDate !== "2026-12-12T09:00:00.000Z" ||
    tournament.endDate !== "2026-12-12T16:00:00.000Z" ||
    tournament.status !== "registration" ||
    tournament.courtCount !== 8 ||
    tournament.categories.length !== 1 ||
    !category ||
    category.id !== "category-open-singles" ||
    category.format !== "single-elimination" ||
    category.pointsToWin !== 11 ||
    category.bestOf !== 1 ||
    category.participants.length !== demoNames.length
  ) return false;

  const timestamp = tournament.createdAt;
  if (tournament.updatedAt !== timestamp) return false;

  const expectedPlayers = demoNames.map((name, index) => {
    const [firstName, ...lastParts] = name.split(" ");
    return { id: `player-${index + 1}`, name: `${firstName} ${lastParts.join(" ")}` };
  });
  const playersMatch = expectedPlayers.every((expected, index) => {
    const player = database.players[index];
    return player.id === expected.id && `${player.firstName} ${player.lastName}` === expected.name && player.createdAt === timestamp && player.updatedAt === timestamp;
  });
  const teamsMatch = expectedPlayers.every((expected, index) => {
    const team = database.teams[index];
    return team.id === `team-${index + 1}` && team.categoryId === category.id && team.name === expected.name && team.playerIds.length === 1 && team.playerIds[0] === expected.id && team.seed === index + 1;
  });
  const matchesAreUnplayed = database.matches.every((match) => match.tournamentId === tournament.id && match.categoryId === category.id && match.scores.length === 0 && match.createdAt === timestamp && match.updatedAt === timestamp);

  return playersMatch && teamsMatch && matchesAreUnplayed;
}

export function saveDatabase(database: AppDatabase): DatabaseSaveResult {
  const parsed = appDatabaseSchema.safeParse(database);
  if (!parsed.success) return { success: false, message: "The database failed validation and was not saved." };

  try {
    window.localStorage.setItem(APP_DATABASE_KEY, JSON.stringify(parsed.data));
    return { success: true };
  } catch {
    return { success: false, message: "Browser storage is unavailable or full. Export a backup before continuing." };
  }
}

export function removeDatabase(): void {
  window.localStorage.removeItem(APP_DATABASE_KEY);
}

export function archiveAndRemoveDatabase(): void {
  const serialized = window.localStorage.getItem(APP_DATABASE_KEY);
  if (serialized !== null) {
    window.localStorage.setItem(`${APP_DATABASE_KEY}.backup.${Date.now()}`, serialized);
  }
  window.localStorage.removeItem(APP_DATABASE_KEY);
}

export function exportStoredDatabase(): string | null {
  return window.localStorage.getItem(APP_DATABASE_KEY);
}