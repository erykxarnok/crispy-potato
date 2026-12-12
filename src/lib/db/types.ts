/** Values that can be bound to SQL parameters. */
export type SqlValue = string | number | null;

export interface RunResult {
  changes: number;
  lastInsertRowId: number;
}

/**
 * The minimal async SQL surface the app depends on. Implemented by expo-sqlite on device and by
 * Node's built-in SQLite in tests, so repositories and migrations run identically in both.
 */
export interface SqlExecutor {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlValue[]): Promise<RunResult>;
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
}

export interface SqlDriver extends SqlExecutor {
  close(): Promise<void>;
}

export interface Database extends SqlExecutor {
  /**
   * Runs `work` atomically. All statements inside must use the provided `tx` executor;
   * calling the outer database from inside a transaction would wait forever.
   */
  transaction<T>(work: (tx: SqlExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
