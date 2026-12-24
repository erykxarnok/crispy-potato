import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';
import { AppState, Platform } from 'react-native';

const DAY = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, gcTime: 7 * DAY, retry: 2, networkMode: 'offlineFirst' },
    mutations: { networkMode: 'always' },
  },
});

/** Only the catalogue (titles, summaries, safety notes) is kept for offline use: never lessons' paid content or personal records. */
export const CATALOGUE = 'catalogue';
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'strikecode.catalogue' });
export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister,
  maxAge: 7 * DAY,
  buster: '1',
  dehydrateOptions: { shouldDehydrateQuery: (query) => query.queryKey[0] === CATALOGUE && query.state.status === 'success' },
};

export async function clearCachedData() {
  queryClient.clear();
  await persister.removeClient();
}

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
  onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)));
}
