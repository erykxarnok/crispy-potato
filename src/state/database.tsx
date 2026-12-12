import { createContext, use, type ReactNode } from 'react';

import type { Database } from '@/lib/db/types';

const DatabaseContext = createContext<Database | null>(null);

export function DatabaseProvider({ db, children }: { db: Database; children: ReactNode }) {
  return <DatabaseContext value={db}>{children}</DatabaseContext>;
}

export function useDatabase(): Database {
  const db = use(DatabaseContext);
  if (!db) throw new Error('useDatabase must be used inside <DatabaseProvider>');
  return db;
}
