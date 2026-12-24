// Expo replaces these at build time, so each must be written out in full.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const httpsOnly = (link: string | undefined) => (link?.startsWith('https://') ? link : null);

export const config = {
  supabaseUrl: url,
  supabaseAnonKey: anonKey,
  isConfigured: url !== '' && anonKey !== '',
  termsUrl: httpsOnly(process.env.EXPO_PUBLIC_TERMS_URL),
  privacyUrl: httpsOnly(process.env.EXPO_PUBLIC_PRIVACY_URL),
};
