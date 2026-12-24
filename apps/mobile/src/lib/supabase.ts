import { createClient } from '@supabase/supabase-js';
import type { Database } from '@strikecode/core';
import { AppState, Platform } from 'react-native';

import { config } from './config';
import { secureStorage } from './secureStorage';

// Placeholders keep the module loadable without settings; the app then shows a setup screen and sends nothing.
const url = config.supabaseUrl || 'http://not-configured.invalid';
const key = config.supabaseAnonKey || 'not-configured';

export const supabase = createClient<Database>(url, key, {
  auth: {
    storage: Platform.OS === 'web' ? undefined : secureStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

/** A client that never touches the saved session, for steps that must not sign the app in halfway. */
export const createTemporaryClient = () =>
  createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'temporary' } });

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}
