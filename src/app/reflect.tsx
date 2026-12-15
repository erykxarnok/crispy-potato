import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card } from '@/components/ui/Card';
import { Doodle } from '@/components/ui/Doodle';
import { FormSection } from '@/components/ui/FormSection';
import { Icon, type IconName } from '@/components/ui/Icon';
import { ModalHeader } from '@/components/ui/ModalHeader';
import { PressableScale } from '@/components/ui/PressableScale';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import type { FocusSession } from '@/domain/analytics';
import {
  CARRY_OVER_LABELS,
  DAY_RATINGS,
  RATING_LABELS,
  REFLECTION_LIMITS,
  daySummaryLine,
  reviewDay,
  type CarryOver,
  type DailyCheckin,
  type DailyReflection,
  type DayRating,
} from '@/domain/daily';
import type { Task } from '@/domain/tasks';
import { endOfDayMs, formatDuration, formatRelativeDay, startOfDayMs, type DayKey } from '@/lib/dates';
import { attempt } from '@/state/actionErrors';
import { reflect } from '@/state/actions';
import { useToday } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useBlocks, useCheckin, useReflection, useSessionsBetween, useTasks } from '@/state/queries';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

const CARRY_OPTIONS: readonly CarryOver[] = ['keep', 'tomorrow', 'letGo'];
const RATING_MOOD: Record<DayRating, 'neutral' | 'calm' | 'happy'> = { 1: 'neutral', 2: 'neutral', 3: 'calm', 4: 'happy', 5: 'happy' };

/** Evening reflection: how the day went, what happens to unfinished tasks, and one lesson. */
export default function ReflectScreen() {
  const today = useToday();
  const router = useRouter();
  const { colors } = useTheme();
  const reflectionQuery = useReflection(today);
  const checkinQuery = useCheckin(today);
  const tasksQuery = useTasks();
  const blocksQuery = useBlocks(today);
  const sessionsQuery = useSessionsBetween(startOfDayMs(today), endOfDayMs(today));

  const shell = (child: ReactNode) => (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ModalHeader title="Reflection" onCancel={() => router.back()} />
      {child}
    </View>
  );

  const error = reflectionQuery.error ?? checkinQuery.error ?? tasksQuery.error ?? blocksQuery.error ?? sessionsQuery.error;
  if (error) return shell(<ErrorState message={error.message} />);
  if (
    reflectionQuery.data === undefined ||
    checkinQuery.data === undefined ||
    !tasksQuery.data ||
    !blocksQuery.data ||
    !sessionsQuery.data
  ) {
    return shell(<LoadingState />);
  }
  return (
    <ReflectForm
      key={today}
      today={today}
      existing={reflectionQuery.data}
      checkin={checkinQuery.data}
      tasks={tasksQuery.data}
      scheduledToday={new Set(blocksQuery.data.map((b) => b.taskId).filter((id): id is string => id !== null))}
      sessions={sessionsQuery.data}
    />
  );
}

interface ReflectFormProps {
  today: DayKey;
  existing: DailyReflection | null;
  checkin: DailyCheckin | null;
  tasks: Task[];
  scheduledToday: ReadonlySet<string>;
  sessions: FocusSession[];
}

function ReflectForm({ today, existing, checkin, tasks, scheduledToday, sessions }: ReflectFormProps) {
  const db = useDatabase();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const [rating, setRating] = useState<DayRating | null>(existing?.rating ?? null);
  const [wentWell, setWentWell] = useState(existing?.wentWell ?? '');
  const [toImprove, setToImprove] = useState(existing?.toImprove ?? '');
  const [carry, setCarry] = useState<Record<string, CarryOver>>({});
  const [saving, setSaving] = useState(false);

  // Computed once, so a task you decide about stays on screen until you save.
  const [review] = useState(() => reviewDay({ tasks, today, scheduledToday, pinned: checkin?.taskIds ?? [], sessions }));
  const { summary, unfinished } = review;

  const plan = useMemo(() => {
    const tomorrow: string[] = [];
    const letGo: string[] = [];
    for (const task of unfinished) {
      if (carry[task.id] === 'tomorrow') tomorrow.push(task.id);
      if (carry[task.id] === 'letGo') letGo.push(task.id);
    }
    return { tomorrow, letGo };
  }, [carry, unfinished]);

  const setAll = (choice: CarryOver) => setCarry(Object.fromEntries(unfinished.map((t) => [t.id, choice])));

  const save = async () => {
    if (rating === null || saving) return;
    setSaving(true);
    const ok = await attempt('Could not save reflection', () => reflect(db, { date: today, rating, wentWell, toImprove }, plan));
    setSaving(false);
    if (ok) router.back();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ModalHeader
        title="Reflection"
        onCancel={() => router.back()}
        onConfirm={() => void save()}
        confirmLabel="Save"
        confirmDisabled={rating === null || saving}
      />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxxl }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <Card pastel="sky" style={styles.summary}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text variant="subhead" color={colors.pastel.sky.ink}>
                  Your day
                </Text>
                <Text variant="callout">{daySummaryLine(summary)}</Text>
              </View>
              <Doodle name="moon" size={56} />
            </View>
            <View style={styles.stats}>
              <Stat icon="check" label="Done" value={String(summary.doneCount)} />
              <Stat icon="clock" label="Focus" value={formatDuration(summary.focusMinutes)} />
              <Stat icon="target" label="Pomodoros" value={String(summary.pomodoros)} />
            </View>
            {checkin?.intention ? (
              <Text variant="footnote" tone="secondary" accessibilityLabel={`This morning's intention: ${checkin.intention}`}>
                This morning: “{checkin.intention}”
              </Text>
            ) : null}
          </Card>

          <FormSection label="How did today go?">
            <View style={styles.ratingRow} accessibilityRole="radiogroup" accessibilityLabel="Day rating">
              {DAY_RATINGS.map((value) => {
                const selected = rating === value;
                return (
                  <PressableScale
                    key={value}
                    onPress={() => setRating(value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    aria-checked={selected}
                    accessibilityLabel={RATING_LABELS[value]}
                    style={[
                      styles.rating,
                      { backgroundColor: selected ? colors.pastel.sky.bg : colors.surface, borderColor: selected ? colors.text : 'transparent' },
                    ]}>
                    <Doodle name="blob" mood={RATING_MOOD[value]} size={34} />
                    <Text variant="caption" tone={selected ? 'primary' : 'secondary'} numberOfLines={1}>
                      {RATING_LABELS[value]}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          </FormSection>

          {unfinished.length > 0 ? (
            <FormSection label="Still open from today" hint="Move them to tomorrow, let them go, or keep them as they are.">
              <View style={styles.bulk}>
                <Text variant="footnote" tone="secondary" style={styles.flex}>
                  {unfinished.length === 1 ? '1 task' : `${unfinished.length} tasks`}
                </Text>
                <PressableScale onPress={() => setAll('tomorrow')} accessibilityRole="button" hitSlop={8}>
                  <Text variant="subhead" color={colors.accent}>
                    All to tomorrow
                  </Text>
                </PressableScale>
              </View>
              <View style={styles.list}>
                {unfinished.map((task) => (
                  <CarryRow
                    key={task.id}
                    task={task}
                    today={today}
                    choice={carry[task.id] ?? 'keep'}
                    onChange={(choice) => setCarry((c) => ({ ...c, [task.id]: choice }))}
                  />
                ))}
              </View>
            </FormSection>
          ) : null}

          <FormSection label="What went well?">
            <TextField
              value={wentWell}
              onChangeText={setWentWell}
              placeholder="A win, big or small"
              multiline
              maxLength={REFLECTION_LIMITS.noteMax}
              accessibilityLabel="What went well"
            />
          </FormSection>

          <FormSection label="What will you change tomorrow?">
            <TextField
              value={toImprove}
              onChangeText={setToImprove}
              placeholder="One small adjustment"
              multiline
              maxLength={REFLECTION_LIMITS.noteMax}
              accessibilityLabel="What to change tomorrow"
            />
          </FormSection>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Icon name={icon} size={15} color={colors.pastel.sky.ink} />
      <Text variant="calloutStrong" style={styles.tabular}>
        {value}
      </Text>
      <Text variant="caption" tone="secondary">
        {label}
      </Text>
    </View>
  );
}

function CarryRow({ task, today, choice, onChange }: { task: Task; today: DayKey; choice: CarryOver; onChange: (c: CarryOver) => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.carry, { backgroundColor: colors.surface }]}>
      <View style={styles.flex}>
        <Text variant="callout" numberOfLines={2}>
          {task.title}
        </Text>
        {task.dueDate ? (
          <Text variant="caption" tone={task.dueDate < today ? 'danger' : 'tertiary'}>
            {task.dueDate < today ? `Overdue · ${formatRelativeDay(task.dueDate, today)}` : 'Due today'}
          </Text>
        ) : null}
      </View>
      <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={`What happens to ${task.title}`}>
        {CARRY_OPTIONS.map((option) => {
          const selected = choice === option;
          return (
            <PressableScale
              key={option}
              onPress={() => onChange(option)}
              activeScale={0.96}
              hitSlop={4}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              accessibilityLabel={`${CARRY_OVER_LABELS[option]}: ${task.title}`}
              style={[styles.choice, { backgroundColor: selected ? colors.accent : colors.surfaceMuted }]}>
              <Text variant="caption" color={selected ? colors.onAccent : colors.textSecondary} numberOfLines={1}>
                {CARRY_OVER_LABELS[option]}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: space.xl, gap: space.xxl },
  summary: { gap: space.md, borderRadius: radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, gap: 2 },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.sm + 2, borderRadius: radius.md },
  tabular: { fontVariant: ['tabular-nums'] },
  ratingRow: { flexDirection: 'row', gap: space.xs + 2 },
  rating: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.sm + 2, borderRadius: radius.md + 2, borderWidth: 1.5 },
  bulk: { flexDirection: 'row', alignItems: 'center' },
  list: { gap: space.sm },
  carry: { padding: space.md, borderRadius: radius.md + 2, gap: space.sm },
  choices: { flexDirection: 'row', gap: space.xs + 2 },
  choice: { flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.pill, minHeight: 36, justifyContent: 'center' },
});
