import type { AppDatabase } from "@/domain/types";

export const APP_DATABASE_VERSION = 1;
export const APP_DATABASE_KEY = `courtside.database.v${APP_DATABASE_VERSION}`;

export type DatabaseLoadResult =
  | { status: "missing" }
  | { status: "loaded"; database: AppDatabase }
  | { status: "invalid"; message: string }
  | { status: "unsupported-version"; version: number };

export type DatabaseSaveResult =
  | { success: true }
  | { success: false; message: string };