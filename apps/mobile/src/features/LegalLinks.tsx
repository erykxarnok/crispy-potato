import { Linking } from 'react-native';

import { Text } from '@/components/ui';
import { config } from '@/lib/config';

/** Shown only when both documents are really published. */
export function LegalLinks({ intro }: { intro: string }) {
  const { termsUrl, privacyUrl } = config;
  if (!termsUrl || !privacyUrl) return null;
  return (
    <Text variant="small" tone="muted">
      {intro}{' '}
      <Text variant="small" tone="accent" role="link" onPress={() => void Linking.openURL(termsUrl)}>terms</Text> and{' '}
      <Text variant="small" tone="accent" role="link" onPress={() => void Linking.openURL(privacyUrl)}>privacy policy</Text>.
    </Text>
  );
}
