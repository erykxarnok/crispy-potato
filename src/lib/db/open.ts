import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import { createDatabase } from './database';
import { migrate } from './migrations';
import type { Database, SqlDriver, SqlValue } from './types';

export const DATABASE_NAME = 'dofirst.db';

function expoDriver(native: SQLite.SQLiteDatabase): SqlDriver {
  const bind = (params?: readonly SqlValue[]) => (params ? [...params] : []);
  return {
    exec: (sql) => native.execAsync(sql),
    run: async (sql, params) => {
      const result = await native.runAsync(sql, bind(params));
      return { changes: result.changes, lastInsertRowId: result.lastInsertRowId };
    },
    all: (sql, params) => native.getAllAsync(sql, bind(params)),
    first: (sql, params) => native.getFirstAsync(sql, bind(params)),
    close: () => native.closeAsync(),
  };
}

/** Opens the app database, configures the connection and applies pending migrations. */
export async function openAppDatabase(): Promise<Database> {
  const native = await SQLite.openDatabaseAsync(DATABASE_NAME);
  // Connection-level pragmas must run outside a transaction.
  if (Platform.OS !== 'web') {
    await native.execAsync('PRAGMA journal_mode = WAL;');
  }
  await native.execAsync('PRAGMA foreign_keys = ON;');
  const db = createDatabase(expoDriver(native));
  await migrate(db);
  return db;
}
