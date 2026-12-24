import { Screen } from '@/components/Screen';
import { Notice } from '@/components/ui';
import { SupportForm } from '@/features/SupportForm';

export default function Help() {
  return (
    <Screen title="Help and support" back="/profile">
      <Notice icon="shield">This is not an emergency service. If you are in danger, contact your local emergency services.</Notice>
      <SupportForm />
    </Screen>
  );
}
