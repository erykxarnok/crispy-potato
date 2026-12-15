import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryPicker } from '@/components/pickers/CategoryPicker';
import { DatePickerSheet } from '@/components/pickers/DatePickerSheet';
import { DurationPicker } from '@/components/pickers/DurationPicker';
import { QuadrantPicker } from '@/components/pickers/QuadrantPicker';
import { TimePickerSheet } from '@/components/pickers/TimePickerSheet';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FormSection } from '@/components/ui/FormSection';
import { ModalHeader } from '@/components/ui/ModalHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ValueButton } from '@/components/ui/ValueButton';
import { ValidationError } from '@/data/errors';
import { focusSecondsForTask } from '@/data/sessionsRepo';
import { getTask } from '@/data/tasksRepo';
import { isQuadrant, type Quadrant } from '@/domain/quadrants';
import { delegationLabel, needsFollowUp, relativeDayPhrase, validateTaskInput, type Priority, type Task, type TaskInputErrors } from '@/domain/tasks';
import { useDelegateSheet } from '@/hooks/useDelegateSheet';
import { useFocusLauncher } from '@/hooks/useFocusLauncher';
import { confirmAction } from '@/lib/confirm';
import { formatClock, formatDuration, formatRelativeDay, formatShortDate, isDayKey, minutesToTime, parseTime, toDayKey, type DayKey } from '@/lib/dates';
import { attempt } from '@/state/actionErrors';
import { addTask, archiveTasks, editTask, removeTask, restoreTask, takeBack, toggleTask } from '@/state/actions';
import { useToday } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useLiveQuery } from '@/state/liveQuery';
import { useCategories, useTasks } from '@/state/queries';
import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

interface FormState {
  title: string;
  description: string;
  dueDate: DayKey | null;
  dueTime: number | null;
  priority: Priority;
  estimatedMinutes: number | null;
  categoryId: string | null;
  quadrant: Quadrant | null;
}

const PRIORITY_OPTIONS = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Low' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'High' },
] as const;

function formFromTask(task: Task): FormState {
  return {
    title: task.title,
    description: task.description,
    dueDate: task.dueDate,
    dueTime: parseTime(task.dueTime),
    priority: task.priority,
    estimatedMinutes: task.estimatedMinutes,
    categoryId: task.categoryId,
    quadrant: task.quadrant,
  };
}

export default function TaskEditorScreen() {
  const params = useLocalSearchParams<{ id?: string; quadrant?: string; dueDate?: string; categoryId?: string }>();
  const db = useDatabase();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const taskQuery = useLiveQuery(['tasks'], `task:${id ?? 'new'}`, async (d) => (id ? getTask(d, id) : null));

  if (id && taskQuery.loading && !taskQuery.data) return <ModalShell><LoadingState /></ModalShell>;
  if (id && (taskQuery.error || !taskQuery.data)) {
    return (
      <ModalShell>
        <ErrorState message={taskQuery.error?.message ?? 'This task no longer exists.'} />
      </ModalShell>
    );
  }

  const initial: FormState = taskQuery.data
    ? formFromTask(taskQuery.data)
    : {
        title: '',
        description: '',
        dueDate: isDayKey(params.dueDate) ? params.dueDate : null,
        dueTime: null,
        priority: 0,
        estimatedMinutes: null,
        categoryId: typeof params.categoryId === 'string' ? params.categoryId : null,
        quadrant: isQuadrant(params.quadrant) ? params.quadrant : null,
      };

  return <TaskForm key={id ?? 'new'} db={db} task={taskQuery.data ?? null} initial={initial} />;
}

/** "1h 15m focused · Created Thu, Dec 10 · Updated Sat, Dec 12" (Updated only when it is a later day). */
function historyLine(task: Task, today: DayKey, focusMinutes: number): string {
  const year = Number(today.slice(0, 4));
  const created = formatShortDate(toDayKey(task.createdAt), year);
  const updated = formatShortDate(toDayKey(task.updatedAt), year);
  const parts = [`Created ${created}`];
  if (updated !== created) parts.push(`Updated ${updated}`);
  if (focusMinutes > 0) parts.unshift(`${formatDuration(focusMinutes)} focused`);
  return parts.join(' · ');
}

function ModalShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ModalHeader title="Task" onCancel={() => router.back()} />
      {children}
    </View>
  );
}

function TaskForm({ db, task, initial }: { db: ReturnType<typeof useDatabase>; task: Task | null; initial: FormState }) {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const launchFocus = useFocusLauncher();
  const categories = useCategories().data ?? [];
  const delegateFlow = useDelegateSheet(useTasks().data);
  const focusQuery = useLiveQuery(['sessions'], `task-focus:${task?.id ?? 'new'}`, async (d) =>
    task ? focusSecondsForTask(d, task.id) : 0,
  );

  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<TaskInputErrors>({});
  const [saving, setSaving] = useState(false);
  const [sheet, setSheet] = useState<'date' | 'time' | null>(null);
  const savedRef = useRef(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key as keyof TaskInputErrors]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const input = {
    title: form.title,
    description: form.description,
    dueDate: form.dueDate,
    dueTime: form.dueDate && form.dueTime !== null ? minutesToTime(form.dueTime) : null,
    priority: form.priority,
    estimatedMinutes: form.estimatedMinutes,
    categoryId: form.categoryId,
    quadrant: form.quadrant,
  };

  const save = async () => {
    if (savedRef.current) return;
    const result = validateTaskInput(input);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      if (task) await editTask(db, task.id, input);
      else await addTask(db, input);
      savedRef.current = true;
      router.back();
    } catch (e) {
      setErrors(e instanceof ValidationError ? e.errors : { title: 'Could not save this task. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!task) return;
    const ok = await confirmAction({
      title: 'Delete task?',
      message: `“${task.title}” will be deleted. Time blocks for it stay on your planner.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    if (await attempt('Could not delete task', () => removeTask(db, task.id))) router.back();
  };

  const focusMinutes = Math.round((focusQuery.data ?? 0) / 60);
  const dueLabel = form.dueDate ? formatRelativeDay(form.dueDate, today) : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ModalHeader
        title={task ? 'Edit task' : 'New task'}
        onCancel={() => router.back()}
        onConfirm={save}
        confirmLabel={task ? 'Save' : 'Add'}
        confirmDisabled={saving || !form.title.trim()}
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
              onChangeText={(v) => set('title', v)}
              placeholder="What needs doing?"
              autoFocus={!task}
              maxLength={200}
              returnKeyType="done"
              submitBehavior="blurAndSubmit"
              onSubmitEditing={() => !task && void save()}
              error={errors.title}
              accessibilityLabel="Task title"
              style={styles.titleInput}
            />
            <View style={[styles.rule, { backgroundColor: colors.border }]} />
            <TextField
              variant="bare"
              value={form.description}
              onChangeText={(v) => set('description', v)}
              placeholder="Add notes"
              multiline
              maxLength={2000}
              error={errors.description}
              accessibilityLabel="Notes"
              style={styles.notesInput}
            />
          </Card>

          <FormSection label="Priority matrix">
            <QuadrantPicker value={form.quadrant} onChange={(q) => set('quadrant', q)} />
          </FormSection>

          {task && !task.archivedAt ? (
            <FormSection label="Delegated to" hint={task.delegatedTo ? undefined : 'Urgent but someone else could do it? Hand it off and set a follow-up.'}>
              <ValueButton
                icon="send"
                label="Delegated to"
                value={delegationLabel(task, today, formatRelativeDay)}
                placeholder="Not delegated"
                tone={needsFollowUp(task, today) ? 'danger' : 'default'}
                onPress={() => delegateFlow.open(task)}
                onClear={task.delegatedTo ? () => void attempt('Could not take the task back', () => takeBack(db, task.id)) : undefined}
              />
            </FormSection>
          ) : null}

          <FormSection label="Priority">
            <SegmentedControl
              accessibilityLabel="Priority"
              options={PRIORITY_OPTIONS}
              value={form.priority}
              onChange={(v) => set('priority', v as Priority)}
            />
          </FormSection>

          <FormSection label="Due">
            <View style={styles.dueRow}>
              <View style={styles.flex}>
                <ValueButton
                  icon="calendar"
                  label="Due date"
                  value={dueLabel}
                  placeholder="No date"
                  tone={form.dueDate && form.dueDate < today && !task?.completedAt ? 'danger' : 'default'}
                  onPress={() => setSheet('date')}
                  onClear={() => setForm((f) => ({ ...f, dueDate: null, dueTime: null }))}
                />
              </View>
              <View style={styles.flex}>
                <ValueButton
                  icon="clock"
                  label="Due time"
                  value={form.dueTime !== null ? formatClock(form.dueTime) : null}
                  placeholder="Any time"
                  onPress={() => {
                    if (!form.dueDate) set('dueDate', today);
                    setSheet('time');
                  }}
                  onClear={() => set('dueTime', null)}
                />
              </View>
            </View>
            {errors.dueDate || errors.dueTime ? (
              <Text variant="caption" tone="danger">
                {errors.dueDate ?? errors.dueTime}
              </Text>
            ) : null}
          </FormSection>

          <FormSection label="Estimated duration">
            <DurationPicker value={form.estimatedMinutes} onChange={(m) => set('estimatedMinutes', m)} />
            {errors.estimatedMinutes ? (
              <Text variant="caption" tone="danger">
                {errors.estimatedMinutes}
              </Text>
            ) : null}
          </FormSection>

          <FormSection label="Category">
            <CategoryPicker categories={categories} value={form.categoryId} onChange={(c) => set('categoryId', c)} />
          </FormSection>

          {task?.archivedAt ? (
            <View style={styles.actions}>
              <Text variant="footnote" tone="secondary" align="center">
                {`Archived ${relativeDayPhrase(toDayKey(task.archivedAt), today, formatRelativeDay)}. It stays out of your lists until you restore it.`}
              </Text>
              <Button
                label="Restore task"
                icon="restore"
                variant="primary"
                onPress={async () => {
                  if (await attempt('Could not restore task', () => restoreTask(db, task.id))) router.back();
                }}
              />
              <Button label="Delete task" icon="trash" variant="danger" onPress={remove} />
              <Text variant="caption" tone="tertiary" align="center">
                {historyLine(task, today, focusMinutes)}
              </Text>
            </View>
          ) : task ? (
            <View style={styles.actions}>
              <View style={styles.actionRow}>
                <Button
                  label="Focus"
                  icon="play"
                  variant="primary"
                  style={styles.flex}
                  disabled={task.completedAt !== null}
                  onPress={() => {
                    router.back();
                    void launchFocus(task.id);
                  }}
                />
                <Button
                  label="Schedule"
                  icon="planner"
                  variant="soft"
                  style={styles.flex}
                  onPress={() => router.replace({ pathname: '/block-editor', params: { taskId: task.id, date: today } })}
                />
              </View>
              <Button
                label={task.completedAt ? 'Mark as not done' : 'Mark as done'}
                icon="check"
                variant="outline"
                onPress={async () => {
                  if (await attempt('Could not update task', () => toggleTask(db, task))) router.back();
                }}
              />
              <Button
                label="Let go (archive)"
                icon="archive"
                variant="outline"
                accessibilityHint="Removes it from your lists; you can restore it from Settings, Archive"
                onPress={async () => {
                  if (await attempt('Could not archive task', () => archiveTasks(db, [task.id]))) router.back();
                }}
              />
              <Button label="Delete task" icon="trash" variant="danger" onPress={remove} />
              <Text variant="caption" tone="tertiary" align="center">
                {historyLine(task, today, focusMinutes)}
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {delegateFlow.sheet}
      <DatePickerSheet
        visible={sheet === 'date'}
        value={form.dueDate}
        today={today}
        onChange={(d) => setForm((f) => ({ ...f, dueDate: d, dueTime: d ? f.dueTime : null }))}
        onClose={() => setSheet(null)}
      />
      <TimePickerSheet
        visible={sheet === 'time'}
        title="Due time"
        value={form.dueTime ?? 17 * 60}
        onChange={(m) => set('dueTime', m)}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: space.xl, gap: space.xxl },
  titleCard: { gap: space.sm, paddingVertical: space.md },
  titleInput: { fontSize: 22, lineHeight: 28, fontWeight: '600', letterSpacing: -0.3, paddingVertical: space.xs },
  rule: { height: StyleSheet.hairlineWidth },
  notesInput: { minHeight: 44, paddingVertical: space.xs },
  dueRow: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  actions: { gap: space.sm, marginTop: space.sm },
  actionRow: { flexDirection: 'row', gap: space.sm },
});
