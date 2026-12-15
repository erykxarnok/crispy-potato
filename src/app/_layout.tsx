import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppLifecycle } from '@/components/AppLifecycle';
import { ErrorState } from '@/components/ui/StateViews';
import { loadSettings } from '@/data/settingsRepo';
import { openAppDatabase } from '@/lib/db/open';
import type { Database } from '@/lib/db/types';
import { configureNotifications } from '@/services/notifications';
import { DatabaseProvider } from '@/state/database';
import { useSettingsStore } from '@/state/settingsStore';
import { useTimerStore } from '@/state/timerStore';
import { loadAppFonts } from '@/theme/fonts';
import { AppThemeProvider, useTheme } from '@/theme/theme';
import { palettes } from '@/theme/tokens';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

type BootState = { status: 'loading' } | { status: 'ready'; db: Database } | { status: 'error'; message: string };

async function boot(): Promise<Database> {
  // The font loads alongside the database; a font failure never blocks the app.
  const [db] = await Promise.all([openAppDatabase(), loadAppFonts()]);
  useSettingsStore.getState().hydrate(await loadSettings(db));
  await useTimerStore.getState().hydrate(db);
  await configureNotifications().catch((e) => console.warn('Notifications unavailable', e));
  return db;
}

export default function RootLayout() {
  const [state, setState] = useState<BootState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    boot()
      .then((db) => active && setState({ status: 'ready', db }))
      .catch((error: unknown) => {
        console.error('Failed to start doFirst', error);
        if (active) setState({ status: 'error', message: error instanceof Error ? error.message : String(error) });
      })
      .finally(() => SplashScreen.hideAsync().catch(() => undefined));
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        {state.status === 'ready' ? (
          <DatabaseProvider db={state.db}>
            <ThemedApp />
          </DatabaseProvider>
        ) : state.status === 'error' ? (
          <AppThemeProvider mode="system">
            <BootError message={state.message} onRetry={retry} />
          </AppThemeProvider>
        ) : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function BootError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <ErrorState message={`doFirst could not open its database. ${message}`} onRetry={onRetry} />
    </View>
  );
}

function ThemedApp() {
  const mode = useSettingsStore((s) => s.settings.themeMode);
  return (
    <AppThemeProvider mode={mode}>
      <Navigation />
    </AppThemeProvider>
  );
}

function Navigation() {
  const { scheme, colors } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.accent,
    },
  };
  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AppLifecycle />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task-editor" options={{ presentation: 'modal' }} />
        <Stack.Screen name="block-editor" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="analytics" />
        <Stack.Screen name="categories" />
        <Stack.Screen name="archive" />
        <Stack.Screen name="check-in" options={{ presentation: 'modal' }} />
        <Stack.Screen name="reflect" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: palettes.light.background },
});
