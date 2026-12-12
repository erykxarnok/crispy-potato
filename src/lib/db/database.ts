import type { Database, SqlDriver, SqlExecutor } from './types';

/**
 * Serializes async work. expo-sqlite's own transactions are not exclusive on a shared
 * connection (other queries may interleave between BEGIN and COMMIT), so every statement is
 * funneled through this queue to keep transactions atomic.
 */
export class SerialQueue {
  private tail: Promise<unknown> = Promise.resolve();

  run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.tail.then(task, task);
    this.tail = result.catch(() => undefined);
    return result;
  }
}

export function createDatabase(driver: SqlDriver): Database {
  const queue = new SerialQueue();
  let closed = false;

  const guard = <T>(task: () => Promise<T>) => {
    if (closed) return Promise.reject(new Error('Database is closed'));
    return queue.run(task);
  };

  const tx: SqlExecutor = {
    exec: (sql) => driver.exec(sql),
    run: (sql, params) => driver.run(sql, params),
    all: (sql, params) => driver.all(sql, params),
    first: (sql, params) => driver.first(sql, params),
  };

  return {
    exec: (sql) => guard(() => driver.exec(sql)),
    run: (sql, params) => guard(() => driver.run(sql, params)),
    all: (sql, params) => guard(() => driver.all(sql, params)),
    first: (sql, params) => guard(() => driver.first(sql, params)),
    transaction: (work) =>
      guard(async () => {
        await driver.exec('BEGIN IMMEDIATE');
        try {
          const result = await work(tx);
          await driver.exec('COMMIT');
          return result;
        } catch (error) {
          try {
            await driver.exec('ROLLBACK');
          } catch {
            // The transaction may already have been rolled back by SQLite.
          }
          throw error;
        }
      }),
    close: () =>
      guard(async () => {
        closed = true;
        await driver.close();
      }),
  };
}
