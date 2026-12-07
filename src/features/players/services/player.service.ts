import type { AppDatabase, Player } from "@/domain/types";
import { currentTimestamp } from "@/lib/utils";

export type NewPlayerInput = { name: string };

export function addPlayer(database: AppDatabase, input: NewPlayerInput, now = currentTimestamp()): AppDatabase {
  const [firstName, ...lastParts] = input.name.trim().split(/\s+/);
  if (!firstName) throw new Error("Enter a player name.");

  const player: Player = {
    id: crypto.randomUUID(),
    firstName,
    lastName: lastParts.join(" "),
    createdAt: now,
    updatedAt: now,
  };
  return { ...database, players: [...database.players, player] };
}

export function removePlayer(database: AppDatabase, playerId: string): AppDatabase {
  if (database.teams.some((team) => team.playerIds.includes(playerId))) {
    throw new Error("This player belongs to a tournament team. Remove the team before deleting the player.");
  }
  return { ...database, players: database.players.filter((player) => player.id !== playerId) };
}