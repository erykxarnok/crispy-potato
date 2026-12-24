import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { Button, Loading, Message } from './ui';
import { errorMessage } from '@/lib/errors';

/** Shows data as soon as there is any (even while offline), otherwise a loading or retry state. */
export function QueryView<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) {
    return <Message title="Couldn't load this" body={errorMessage(query.error)} action={<Button kind="secondary" title="Try again" busy={query.isFetching} onPress={() => void query.refetch()} />} />;
  }
  return <Loading />;
}
