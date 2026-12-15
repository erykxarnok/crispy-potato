import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DatePickerSheet } from '@/components/pickers/DatePickerSheet';
import { TimePickerSheet } from '@/components/pickers/TimePickerSheet';
import { TaskPickerSheet } from '@/components/planner/TaskPickerSheet';
import { DEFAULT_BLOCK_MINUTES } from '@/components/planner/UnscheduledSheet';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { FormSection } from '@/components/ui/FormSection';
import { Icon } from '@/components/ui/Icon';
import { ModalHeader } from '@/components/ui/ModalHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ValueButton } from '@/components/ui/ValueButton';
import { getBlock } from '@/data/blocksRepo';
import { ValidationError } from '@/data/errors';
import { conflictsWith, suggestBlockStart, validateBlockInput, type TimeBlock, type TimeBlockErrors } from '@/domain/planner';
import type { Task } from '@/domain/tasks';
import { blockTitle } from '@/domain/today';
import { useFocusLauncher } from '@/hooks/useFocusLauncher';
import { useLookup } from '@/hooks/useLookup';
import { confirmAction } from '@/lib/confirm';
import { MINUTES_PER_DAY, formatClock, formatClockRange, formatDuration, formatRelativeDay, isDayKey, minuteOfDay, type DayKey } from '@/lib/dates';
import { attempt } from '@/state/actionErrors';
import { addBlock, editBlock, removeBlock } from '@/state/actions';
import { useClock } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useLiveQuery } from '@/state/liveQuery';
import { useBlocks, useTasks } from '@/state/queries';
import { useSettings } from '@/state/settingsStore';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

interface FormState {
  title: string;
  taskId: string | null;
  date: DayKey;
  startMinute: number;
  endMinute: number;
  notes: string;
}

const DURATIONS = [15, 25, 30, 45, 60, 90, 120];

function parseMinute(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{1,4}$/.test(value)) return null;
  const n = Number(value);
  return n >= 0 && n < MINUTES_PER_DAY ? n : null;
}

export default function BlockEditorScreen() {
  const params = useLocalSearchParams<{ id?: string; date?: string; start?: string; taskId?: string }>();
  const { now, today } = useClock();
  const settings = useSettings();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const initialDate = isDayKey(params.date) ? params.date : today;

  const blockQuery = useLiveQuery(['blocks'], `block:${id ?? 'new'}`, async (d) => (id ? getBlock(d, id) : null));
  const tasksQuery = useTasks();
  const dayBlocks = useBlocks(initialDate);

  const loading = (id && !blockQuery.data && blockQuery.loading) || !tasksQuery.data || (!id && !dayBlocks.data);
  if (id && !blockQuery.loading && (blockQuery.error || !blockQuery.data)) {
    return (
      <ModalShell>
        <ErrorState message={blockQuery.error?.message ?? 'This time block no longer exists.'} />
      </ModalShell>
    );
  }
  if (tasksQuery.error || dayBlocks.error) {
    return (
      <ModalShell>
        <ErrorState message={(tasksQuery.error ?? dayBlocks.error)?.message ?? 'Could not load your planner.'} />
      </ModalShell>
    );
  }
  if (loading) {
    return (
      <ModalShell>
        <LoadingState />
      </ModalShell>
    );
  }

  const tasks = tasksQuery.data ?? [];
  const block = blockQuery.data ?? null;
  let initial: FormState;
  if (block) {
    initial = {
      title: block.title,
      taskId: block.taskId,
      date: block.date,
      startMinute: block.startMinute,
      endMinute: block.endMinute,
      notes: block.notes,
    };
  } else {
    const linked = typeof params.taskId === 'string' ? tasks.find((t) => t.id === params.taskId) : undefined;
    const duration = linked ? (linked.estimatedMinutes ?? DEFAULT_BLOCK_MINUTES) : 60;
    const start =
      parseMinute(params.start) ??
      suggestBlockStart(dayBlocks.data ?? [], duration, {
        isToday: initialDate === today,
        nowMinute: minuteOfDay(now),
        dayStartHour: settings.dayStartHour,
        dayEndHour: settings.dayEndHour,
      });
    initial = {
      title: '',
      taskId: linked?.id ?? null,
      date: initialDate,
      startMinute: start,
      endMinute: Math.min(start + duration, MINUTES_PER_DAY),
      notes: '',
    };
  }

  return <BlockForm key={id ?? 'new'} block={block} tasks={tasks} initial={initial} />;
}

function ModalShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ModalHeader title="Time block" onCancel={() => router.back()} />
      {children}
    </View>
  );
}

function BlockForm({ block, tasks, initial }: { block: TimeBlock | null; tasks: readonly Task[]; initial: FormState }) {
  const db = useDatabase();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const today = useClock((s) => s.today);
  const launchFocus = useFocusLauncher();
  const taskMap = useLookup(tasks);

  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<TimeBlockErrors>({});
  const [saving, setSaving] = useState(false);
  const [sheet, setSheet] = useState<'task' | 'date' | 'start' | 'end' | null>(null);
  const savedRef = useRef(false);

  const dayBlocks = useBlocks(form.date).data ?? [];
  const conflicts = conflictsWith(form, dayBlocks, block?.id);
  const linkedTask = form.taskId ? (taskMap.get(form.taskId) ?? null) : null;
  const duration = form.endMinute - form.startMinute;
  const openTasks = tasks.filter((t) => t.completedAt === null);

  const patch = (next: Partial<FormState>) => {
    setForm((f) => ({ ...f, ...next }));
    setErrors({});
  };

  /** Move the block, keeping its length (clamped to the end of the day). */
  const setStart = (minute: number) => {
    const length = Math.max(duration, 5);
    const start = Math.min(minute, MINUTES_PER_DAY - 5);
    patch({ startMinute: start, endMinute: Math.min(start + length, MINUTES_PER_DAY) });
  };

  const setLength = (minutes: number) => {
    const start = Math.min(form.startMinute, MINUTES_PER_DAY - minutes);
    patch({ startMinute: start, endMinute: start + minutes });
  };

  const pickTask = (task: Task | null) => {
    const next: Partial<FormState> = { taskId: task?.id ?? null };
    // A freshly created block adopts the task's estimate until the user picks a length.
    if (!block && task?.estimatedMinutes && duration === initial.endMinute - initial.startMinute) {
      next.endMinute = Math.min(form.startMinute + task.estimatedMinutes, MINUTES_PER_DAY);
    }
    patch(next);
  };

  const input = form;

  const save = async () => {
    if (savedRef.current) return;
    const result = validateBlockInput(input);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      if (block) await editBlock(db, block.id, input);
      else await addBlock(db, input);
      savedRef.current = true;
      router.back();
    } catch (e) {
      setErrors(e instanceof ValidationError ? (e.errors as TimeBlockErrors) : { time: 'Could not save this block. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!block) return;
    const ok = await confirmAction({
      title: 'Delete time block?',
      message: `“${blockTitle(block, taskMap)}” will be removed from your planner. Its task is kept.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    if (!(await attempt('Could not delete time block', () => removeBlock(db, block.id)))) return;
    savedRef.current = true;
    router.back();
  };

  const canSave = !saving && (form.title.trim().length > 0 || form.taskId !== null);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ModalHeader
        title={block ? 'Edit block' : 'New block'}
        onCancel={() => router.back()}
        onConfirm={save}
        confirmLabel={block ? 'Save' : 'Add'}
        confirmDisabled={!canSave}
      />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxxl }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <Card style={styles.titleCard}>
            <TextField
              variant="bare"
              value={form.title}
              onChangeText={(v) => patch({ title: v })}
              placeholder={linkedTask ? linkedTask.title : 'What is this time for?'}
              maxLength={120}
              returnKeyType="done"
              error={errors.title}
              accessibilityLabel="Block title"
              style={styles.titleInput}
            />
            {linkedTask && !form.title.trim() ? (
              <Text variant="caption" tone="tertiary">
                Uses the task’s title. Type to rename this block.
              </Text>
            ) : null}
          </Card>

          <FormSection label="Task">
            <ValueButton
              icon="tasks"
              label="Linked task"
              value={linkedTask?.title ?? (form.taskId ? 'Deleted task' : null)}
              placeholder="Link a task (optional)"
              onPress={() => setSheet('task')}
              onClear={() => patch({ taskId: null })}
            />
          </FormSection>

          <FormSection label="When">
            <ValueButton icon="calendar" label="Date" value={formatRelativeDay(form.date, today)} placeholder="Choose a date" onPress={() => setSheet('date')} />
            <View style={styles.timeRow}>
              <View style={styles.flex}>
                <ValueButton icon="clock" label="Starts" value={formatClock(form.startMinute)} placeholder="Start" onPress={() => setSheet('start')} />
              </View>
              <Icon name="arrowRight" size={16} color={colors.textTertiary} />
              <View style={styles.flex}>
                <ValueButton
                  icon="clock"
                  label="Ends"
                  value={form.endMinute >= MINUTES_PER_DAY ? 'Midnight' : formatClock(form.endMinute)}
                  placeholder="End"
                  tone={errors.time ? 'danger' : 'default'}
                  onPress={() => setSheet('end')}
                />
              </View>
            </View>
            <View style={styles.chips} accessibilityLabel="Block length">
              {DURATIONS.map((m) => (
                <Chip key={m} label={formatDuration(m)} selected={duration === m} onPress={() => setLength(m)} />
              ))}
            </View>
            {errors.time || errors.date ? (
              <Text variant="caption" tone="danger">
                {errors.time ?? errors.date}
              </Text>
            ) : duration > 0 && !DURATIONS.includes(duration) ? (
              <Text variant="caption" tone="tertiary">
                {formatDuration(duration)}
              </Text>
            ) : null}
          </FormSection>

          {conflicts.length > 0 && duration > 0 ? (
            <View style={[styles.warning, { backgroundColor: colors.warningSoft }]} accessibilityLiveRegion="polite">
              <Icon name="alert" size={18} color={colors.warning} strokeWidth={2} />
              <View style={styles.flex}>
                <Text variant="subhead" tone="warning">
                  Overlaps {conflicts.length === 1 ? 'another block' : `${conflicts.length} blocks`}
                </Text>
                {conflicts.slice(0, 3).map((c) => (
                  <Text key={c.id} variant="caption" tone="secondary" numberOfLines={1}>
                    {blockTitle(c, taskMap)} · {formatClockRange(c.startMinute, c.endMinute)}
                  </Text>
                ))}
                <Text variant="caption" tone="tertiary">
                  You can still save it.
                </Text>
              </View>
            </View>
          ) : null}

          <FormSection label="Notes">
            <Card style={styles.notesCard}>
              <TextField
                variant="bare"
                value={form.notes}
              onChangeText={(v) => patch({ notes: v })}
                placeholder="Agenda, links, what done looks like"
                multiline
                maxLength={1000}
                error={errors.notes}
                accessibilityLabel="Notes"
                style={styles.notes}
              />
            </Card>
          </FormSection>

          {block ? (
            <View style={styles.actions}>
              {linkedTask && linkedTask.completedAt === null ? (
                <Button
                  label="Focus on this task"
                  icon="play"
                  variant="primary"
                  onPress={() => {
                    router.back();
                    void launchFocus(linkedTask.id);
                  }}
                />
              ) : null}
              <Button label="Delete block" icon="trash" variant="danger" onPress={remove} />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <TaskPickerSheet
        visible={sheet === 'task'}
        tasks={openTasks}
        today={today}
        selectedId={form.taskId}
        title="Link a task"
        onSelect={pickTask}
        onClose={() => setSheet(null)}
      />
      <DatePickerSheet
        visible={sheet === 'date'}
        value={form.date}
        today={today}
        title="Date"
        allowClear={false}
        onChange={(d) => d && patch({ date: d })}
        onClose={() => setSheet(null)}
      />
      <TimePickerSheet visible={sheet === 'start'} title="Starts" value={form.startMinute} onChange={setStart} onClose={() => setSheet(null)} />
      <TimePickerSheet
        visible={sheet === 'end'}
        title="Ends"
        value={Math.min(form.endMinute, MINUTES_PER_DAY - 5)}
        onChange={(m) => patch({ endMinute: m === 0 ? MINUTES_PER_DAY : m })}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: space.xl, gap: space.xxl },
  titleCard: { gap: space.xs, paddingVertical: space.md },
  notesCard: { paddingVertical: space.sm },
  titleInput: { fontSize: 22, lineHeight: 28, fontWeight: '600', letterSpacing: -0.3, paddingVertical: space.xs },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  warning: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  notes: { minHeight: 88, paddingVertical: space.xs, textAlignVertical: 'top' },
  actions: { gap: space.sm },
});
