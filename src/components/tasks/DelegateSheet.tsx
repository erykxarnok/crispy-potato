import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DELEGATE_NAME_MAX, relativeDayPhrase, validateDelegation, type DelegationInput, type Task } from '@/domain/tasks';
import { addDays, formatRelativeDay, type DayKey } from '@/lib/dates';
import { space } from '@/theme/tokens';

import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { TextField } from '../ui/TextField';

export interface DelegateSheetProps {
  visible: boolean;
  /** The task being handed off; kept after closing so the content holds still while it slides out. */
  task: Task | null;
  today: DayKey;
  /** Names used before, most recent first, offered as one-tap choices. */
  people: readonly string[];
  onClose: () => void;
  /** Resolves to true when saved (the sheet then closes). */
  onSave: (task: Task, input: DelegationInput) => Promise<boolean>;
  onTakeBack: (task: Task) => void;
}

const FOLLOW_UPS = [
  { days: 1, label: 'Tomorrow' },
  { days: 3, label: 'In 3 days' },
  { days: 7, label: 'Next week' },
  { days: 14, label: 'In 2 weeks' },
] as const;

/** Hand a task to someone and choose when to check in with them. */
export function DelegateSheet(props: DelegateSheetProps) {
  return (
    <Sheet
      visible={props.visible && props.task !== null}
      onClose={props.onClose}
      title={props.task?.delegatedTo ? 'Delegated' : 'Delegate'}
      subtitle={props.task?.title}>
      {/* Keyed by task so the form starts from that task's current hand-off each time. */}
      {props.task ? <DelegateForm key={`${props.task.id}:${props.task.updatedAt}`} {...props} task={props.task} /> : null}
    </Sheet>
  );
}

function DelegateForm({ task, today, people, onClose, onSave, onTakeBack }: DelegateSheetProps & { task: Task }) {
  const [name, setName] = useState(task.delegatedTo ?? '');
  const [followUp, setFollowUp] = useState<DayKey | null>(task.followUpDate ?? (task.delegatedTo ? null : addDays(today, 3)));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const options = FOLLOW_UPS.map((o) => ({ date: addDays(today, o.days), label: o.label }));
  const custom = followUp && !options.some((o) => o.date === followUp) ? followUp : null;
  const suggestions = people.filter((p) => p.toLowerCase() !== name.trim().toLowerCase()).slice(0, 6);

  const save = async () => {
    const input = { delegatedTo: name, followUpDate: followUp };
    const result = validateDelegation(input);
    if (!result.ok) {
      setError(result.errors.delegatedTo ?? result.errors.followUpDate);
      return;
    }
    setBusy(true);
    const ok = await onSave(task, input);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <>
      <TextField
        label="Who is doing it?"
        value={name}
        onChangeText={(v) => {
          setName(v);
          if (error) setError(undefined);
        }}
        placeholder="Name"
        error={error}
        autoFocus={!task.delegatedTo}
        maxLength={DELEGATE_NAME_MAX}
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        accessibilityLabel="Delegate to"
      />
      {suggestions.length > 0 ? (
        <View style={styles.chips} accessibilityLabel="People you delegated to before">
          {suggestions.map((p) => (
            <Chip key={p} label={p} icon="send" onPress={() => setName(p)} accessibilityLabel={`Delegate to ${p}`} />
          ))}
        </View>
      ) : null}

      <Text variant="subhead" style={styles.label}>
        Follow up
      </Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Follow up">
        {options.map((o) => (
          <Chip key={o.label} label={o.label} selected={followUp === o.date} onPress={() => setFollowUp(o.date)} />
        ))}
        {custom ? <Chip label={formatRelativeDay(custom, today)} selected onPress={() => setFollowUp(custom)} /> : null}
        <Chip label="No follow-up" selected={followUp === null} onPress={() => setFollowUp(null)} />
      </View>
      <Text variant="caption" tone="tertiary">
        {followUp
          ? `It comes back to Today ${relativeDayPhrase(followUp, today, formatRelativeDay)} so you can check in.`
          : 'It stays off your list and comes back to Today when it is due.'}
      </Text>

      <View style={styles.actions}>
        <Button label={task.delegatedTo ? 'Save' : 'Delegate'} icon="send" onPress={() => void save()} loading={busy} disabled={busy || !name.trim()} fullWidth />
        {task.delegatedTo ? (
          <Button
            label="Take it back"
            icon="arrowLeft"
            variant="outline"
            fullWidth
            onPress={() => {
              onClose();
              onTakeBack(task);
            }}
          />
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  label: { marginTop: space.sm },
  actions: { gap: space.sm, marginTop: space.md },
});
