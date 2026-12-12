/**
 * Test-only SQL driver backed by Node's built-in SQLite (node:sqlite). It lets migrations and
 * repositories run against a real SQLite engine in Jest, with the same SQL as on device.
 */
import { createDatabase } from '@/lib/db/database';
import { migrate } from '@/lib/db/migrations';
import type { Database, SqlDriver, SqlValue } from '@/lib/db/types';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

export function createNodeDriver(path = ':memory:'): SqlDriver {
  const native = new DatabaseSync(path);
  native.exec('PRAGMA foreign_keys = ON;');
  const params = (p?: readonly SqlValue[]) => (p ?? []) as SqlValue[];
  return {
    exec: async (sql) => {
      native.exec(sql);
    },
    run: async (sql, p) => {
      const r = native.prepare(sql).run(...params(p));
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    all: async <T,>(sql: string, p?: readonly SqlValue[]) => native.prepare(sql).all(...params(p)) as T[],
    first: async <T,>(sql: string, p?: readonly SqlValue[]) =>
      (native.prepare(sql).get(...params(p)) as T | undefined) ?? null,
    close: async () => {
      native.close();
    },
  };
}

export async function createTestDatabase(path?: string): Promise<Database> {
  const db = createDatabase(createNodeDriver(path));
  await migrate(db);
  return db;
}
