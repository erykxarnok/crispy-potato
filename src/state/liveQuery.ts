import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';

import type { Database } from '@/lib/db/types';

import { useDatabase } from './database';

/** Data domains that queries can subscribe to and mutations can invalidate. */
export type Topic = 'tasks' | 'categories' | 'blocks' | 'sessions' | 'settings' | 'daily';

const versions: Record<Topic, number> = { tasks: 0, categories: 0, blocks: 0, sessions: 0, settings: 0, daily: 0 };
const listeners = new Set<() => void>();

/** Marks topics as changed so every live query that depends on them refetches. */
export function invalidate(...topics: Topic[]): void {
  for (const t of topics) versions[t]++;
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export interface LiveQueryResult<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
}

interface Settled<T> {
  key: string;
  version: string;
  data: T | undefined;
  error: Error | null;
}

/**
 * Runs `query` against the database and re-runs it whenever one of `topics` is invalidated or
 * `key` changes. While refetching after an invalidation the previous data stays visible; when the
 * key changes (a different day, a different filter) stale data is hidden. Results from superseded
 * runs are discarded.
 */
export function useLiveQuery<T>(topics: readonly Topic[], key: string, query: (db: Database) => Promise<T>): LiveQueryResult<T> {
  const db = useDatabase();
  const version = useSyncExternalStore(subscribe, () => topics.map((t) => versions[t]).join('.'));
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const run = useEffectEvent(() => query(db));

  useEffect(() => {
    let active = true;
    run().then(
      (data) => {
        if (active) setSettled({ key, version, data, error: null });
      },
      (error: unknown) => {
        if (!active) return;
        const err = error instanceof Error ? error : new Error(String(error));
        setSettled((prev) => ({ key, version, data: prev?.key === key ? prev.data : undefined, error: err }));
      },
    );
    return () => {
      active = false;
    };
  }, [version, key, db]);

  const sameKey = settled?.key === key;
  return {
    data: sameKey ? settled.data : undefined,
    error: sameKey ? settled.error : null,
    loading: !sameKey || settled.version !== version,
  };
}
