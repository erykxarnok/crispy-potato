import { useMemo } from 'react';

/** Map from id to item for quick joins in render. */
export function useLookup<T extends { id: string }>(items: readonly T[] | undefined): ReadonlyMap<string, T> {
  return useMemo(() => new Map((items ?? []).map((item) => [item.id, item])), [items]);
}
