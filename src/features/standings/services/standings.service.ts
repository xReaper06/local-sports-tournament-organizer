import { calculateStandings } from "@/domain/standings/calculate";
import type { AppDatabase, Standing } from "@/domain/types";

export function getCategoryStandings(database: AppDatabase, categoryId: string): Standing[] {
  return calculateStandings(database, categoryId);
}