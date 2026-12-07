"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { AppDatabase } from "@/domain/types";
import { createInitialDatabase } from "@/domain/tournament/seed";
import { archiveAndRemoveDatabase, loadDatabase, saveDatabase } from "@/lib/storage/storage.service";

type AppContextValue = {
  database: AppDatabase;
  isLoading: boolean;
  canWrite: boolean;
  storageError: string | null;
  updateDatabase: (update: (database: AppDatabase) => AppDatabase) => void;
  startFreshDatabase: () => boolean;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [database, setDatabase] = useState(createInitialDatabase);
  const [isLoading, setIsLoading] = useState(true);
  const [canWrite, setCanWrite] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const result = loadDatabase();
      if (result.status === "loaded") {
        setDatabase(result.database);
        setCanWrite(true);
      } else if (result.status === "missing") {
        setDatabase(createInitialDatabase());
        setCanWrite(true);
      } else if (result.status === "invalid") {
        setStorageError(result.message);
        setDatabase(createInitialDatabase());
      } else {
        setStorageError(`Saved data uses database version ${result.version}, which this app cannot read yet. It has been preserved.`);
        setDatabase(createInitialDatabase());
      }
      setIsLoading(false);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (isLoading || !canWrite) return;
    const timeout = window.setTimeout(() => {
      const result = saveDatabase(database);
      if (!result.success) {
        setCanWrite(false);
        setStorageError(result.message);
      }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [database, isLoading, canWrite]);

  function updateDatabase(update: (current: AppDatabase) => AppDatabase) {
    if (!canWrite) return;
    setDatabase((current) => update(current));
  }

  function startFreshDatabase() {
    try {
      archiveAndRemoveDatabase();
      setDatabase(createInitialDatabase());
      setStorageError(null);
      setCanWrite(true);
      return true;
    } catch {
      setStorageError("The existing data could not be backed up. It was not replaced.");
      return false;
    }
  }

  return (
    <AppContext.Provider value={{ database, isLoading, canWrite, storageError, updateDatabase, startFreshDatabase }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppDatabase() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppDatabase must be used within AppProvider.");
  return context;
}