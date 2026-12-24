import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Screen } from '@/components/Screen';
import { Button, Message, Text } from '@/components/ui';
import { LaunchScreen } from '@/features/LaunchScreen';
import { SupportForm } from '@/features/SupportForm';
import { auth } from '@/lib/auth';
import { config } from '@/lib/config';
import { errorMessage } from '@/lib/errors';
import { deviceTimeZone, useProfile, useUpdateProfile } from '@/lib/queries';
import { persistOptions, queryClient } from '@/lib/queryClient';
import { SessionProvider, useSession } from '@/lib/session';
import { color } from '@/theme';

export { ErrorBoundary } from 'expo-router';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ BarlowCondensed_700Bold, Inter_400Regular, Inter_600SemiBold });
  // System fonts are better than no app.
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <SessionProvider>
          <View style={{ flex: 1, backgroundColor: color.background }}>
            {config.isConfigured ? <Navigator /> : <NotConfigured />}
          </View>
        </SessionProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}

function NotConfigured() {
  useEffect(() => void SplashScreen.hideAsync(), []);
  return (
    <Screen title="Setup needed">
      <Message title="No server address" body="This build has no Supabase settings. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then build it again. See README.md." />
    </Screen>
  );
}

function Navigator() {
  const session = useSession();
  const profile = useProfile();
  useTimeZoneSync();

  const signedIn = session.status === 'signedIn';
  const loading = session.status === 'loading' || (signedIn && profile.isPending);
  useEffect(() => {
    if (!loading) void SplashScreen.hideAsync();
  }, [loading]);
  if (loading) return <LaunchScreen />;
  if (signedIn && !profile.data) {
    return (
      <Screen title="Can't connect">
        <Message title="Your account didn't load" body={errorMessage(profile.error)} action={<Button title="Try again" busy={profile.isFetching} onPress={() => void profile.refetch()} />} />
        <Button kind="quiet" title="Sign out" onPress={() => void auth.signOut()} />
      </Screen>
    );
  }
  if (signedIn && profile.data?.account_status === 'suspended') {
    return (
      <Screen title="Account suspended">
        <Text tone="muted">You can&apos;t train with this account right now. If you think this is a mistake, write to us here.</Text>
        <SupportForm />
        <Button kind="secondary" title="Sign out" onPress={() => void auth.signOut()} />
      </Screen>
    );
  }

  const onboarded = signedIn && !!profile.data?.onboarded_at;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.background } }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="category/[slug]" />
        <Stack.Screen name="course/[slug]" />
        <Stack.Screen name="lesson/[id]" />
        <Stack.Screen name="settings/training" />
        <Stack.Screen name="settings/subscription" />
        <Stack.Screen name="settings/privacy" />
        <Stack.Screen name="settings/help" />
        <Stack.Screen name="settings/delete-account" />
      </Stack.Protected>
    </Stack>
  );
}

/** Keeps streaks on the learner's own calendar when they travel. */
function useTimeZoneSync() {
  const { data } = useProfile();
  const { mutate, isPending, isError } = useUpdateProfile();
  const saved = data?.onboarded_at ? data.time_zone : null;
  useEffect(() => {
    const current = deviceTimeZone();
    if (saved && saved !== current && !isPending && !isError) mutate({ time_zone: current });
  }, [saved, isPending, isError, mutate]);
}
