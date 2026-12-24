import { QueryView } from '@/components/QueryView';
import { Screen } from '@/components/Screen';
import { Card, Text } from '@/components/ui';
import { useEntitlement } from '@/lib/queries';

const statusText = {
  active: 'Active',
  grace_period: 'Payment problem. You still have access while your store retries.',
  cancelled: 'Cancelled. Access continues until the end of the paid period.',
  billing_issue: 'Payment problem. Update your payment method in your app store.',
  expired: 'Expired',
  refunded: 'Refunded',
} as const;

export default function Subscription() {
  const entitlement = useEntitlement();
  return (
    <Screen title="Subscription" back="/profile">
      <QueryView query={entitlement}>
        {({ hasPremium, record }) => (
          <Card>
            <Text variant="heading">{hasPremium ? 'Premium' : 'Free plan'}</Text>
            {record ? <Text>{statusText[record.status]}</Text> : <Text tone="muted">You have the free courses and preview lessons.</Text>}
            {record?.current_period_ends_at ? (
              <Text variant="small" tone="muted">{record.will_renew ? 'Renews' : 'Ends'} {new Date(record.current_period_ends_at).toLocaleDateString()}</Text>
            ) : null}
            {!hasPremium ? <Text variant="small" tone="muted">Premium isn&apos;t on sale yet.</Text> : null}
          </Card>
        )}
      </QueryView>
    </Screen>
  );
}
