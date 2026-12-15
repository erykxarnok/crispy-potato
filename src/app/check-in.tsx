import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QuickAdd } from '@/components/tasks/QuickAdd';
import { Doodle } from '@/components/ui/Doodle';
import { FormSection } from '@/components/ui/FormSection';
import { Icon } from '@/components/ui/Icon';
import { ModalHeader } from '@/components/ui/ModalHeader';
import { PressableScale } from '@/components/ui/PressableScale';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { CHECKIN_LIMITS, ENERGY_INFO, ENERGY_LEVELS, type DailyCheckin, type Energy } from '@/domain/daily';
import { rankTasks, type Task } from '@/domain/tasks';
import { formatRelativeDay, type DayKey } from '@/lib/dates';
import { attempt } from '@/state/actionErrors';
import { addTask, checkIn } from '@/state/actions';
import { useToday } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useBlocks, useCheckin, useTasks } from '@/state/queries';
import { useTheme } from '@/theme/theme';
import { radius, space, type PastelName } from '@/theme/tokens';

const ENERGY_PASTEL: Record<Energy, PastelName> = { 1: 'sky', 2: 'mint', 3: 'peach' };
const CANDIDATES = 15;

/** Morning check-in: energy, an intention, and up to three tasks to do first. */
export default function CheckInScreen() {
  const today = useToday();
  const checkinQuery = useCheckin(today);
  const tasksQuery = useTasks();
  const router = useRouter();
  const { colors } = useTheme();

  const shell = (child: ReactNode) => (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ModalHeader title="Morning check-in" onCancel={() => router.back()} />
      {child}
    </View>
  );

  if (checkinQuery.error || tasksQuery.error) return shell(<ErrorState message={(checkinQuery.error ?? tasksQuery.error)!.message} />);
  if (checkinQuery.loading && checkinQuery.data === undefined) return shell(<LoadingState />);
  if (!tasksQuery.data) return shell(<LoadingState />);
  return <CheckInForm key={today} today={today} existing={checkinQuery.data ?? null} tasks={tasksQuery.data} />;
}

function CheckInForm({ today, existing, tasks }: { today: DayKey; existing: DailyCheckin | null; tasks: Task[] }) {
  const db = useDatabase();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const blocks = useBlocks(today).data;

  const [energy, setEnergy] = useState<Energy | null>(existing?.energy ?? null);
  const [intention, setIntention] = useState(existing?.intention ?? '');
  const [picks, setPicks] = useState<string[]>(existing?.taskIds ?? []);
  const [saving, setSaving] = useState(false);

  const candidates = useMemo(() => {
    const scheduledToday = new Set((blocks ?? []).map((b) => b.taskId).filter((id): id is string => id !== null));
    const ranked = rankTasks(tasks, { today, scheduledToday });
    // The order never depends on what is picked, so rows hold still while you choose; a pick that
    // ranks below the cut-off is kept visible at the end.
    return [...ranked.slice(0, CANDIDATES), ...ranked.slice(CANDIDATES).filter((t) => picks.includes(t.id))];
  }, [tasks, blocks, today, picks]);

  const toggle = (id: string) =>
    setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= CHECKIN_LIMITS.picksMax ? p : [...p, id]));

  const save = async () => {
    if (energy === null || saving) return;
    setSaving(true);
    const ok = await attempt('Could not save check-in', () => checkIn(db, { date: today, energy, intention, taskIds: picks }));
    setSaving(false);
    if (ok) router.back();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ModalHeader
        title="Morning check-in"
        onCancel={() => router.back()}
        onConfirm={() => void save()}
        confirmLabel={existing ? 'Save' : 'Start'}
        confirmDisabled={energy === null || saving}
      />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxxl }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <FormSection label="How is your energy?">
            <View style={styles.energyRow} accessibilityRole="radiogroup" accessibilityLabel="Energy">
              {ENERGY_LEVELS.map((level) => {
                const info = ENERGY_INFO[level];
                const tone = colors.pastel[ENERGY_PASTEL[level]];
                const selected = energy === level;
                return (
                  <PressableScale
                    key={level}
                    onPress={() => setEnergy(level)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    aria-checked={selected}
                    accessibilityLabel={`${info.label} energy`}
                    style={[styles.energy, { backgroundColor: tone.bg, borderColor: selected ? colors.text : 'transparent' }]}>
                    <Doodle name="blob" mood={info.mood} size={48} />
                    <Text variant="calloutStrong" color={tone.ink}>
                      {info.label}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
            {energy !== null ? (
              <Text variant="footnote" tone="secondary" accessibilityLiveRegion="polite">
                {ENERGY_INFO[energy].advice}
              </Text>
            ) : null}
          </FormSection>

          <FormSection label="What would make today a win?">
            <TextField
              value={intention}
              onChangeText={setIntention}
              placeholder="e.g. Send the proposal"
              maxLength={CHECKIN_LIMITS.intentionMax}
              returnKeyType="done"
              accessibilityLabel="Intention for today"
            />
          </FormSection>

          <FormSection label="Pick up to three to do first" hint="They lead “My priorities” on Today, in this order.">
            {candidates.length === 0 ? (
              <Text variant="footnote" tone="tertiary">
                No open tasks yet. Add one below.
              </Text>
            ) : (
              <View style={styles.list}>
                {candidates.map((task) => {
                  const index = picks.indexOf(task.id);
                  const picked = index >= 0;
                  const full = !picked && picks.length >= CHECKIN_LIMITS.picksMax;
                  return (
                    <PressableScale
                      key={task.id}
                      onPress={() => toggle(task.id)}
                      disabled={full}
                      activeScale={0.99}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: picked, disabled: full }}
                      aria-checked={picked}
                      accessibilityLabel={picked ? `${task.title}, pick ${index + 1}` : task.title}
                      style={[
                        styles.pick,
                        { backgroundColor: colors.surface, borderColor: picked ? colors.accent : 'transparent', opacity: full ? 0.5 : 1 },
                      ]}>
                      <View style={[styles.badge, picked ? { backgroundColor: colors.accent } : { borderColor: colors.borderStrong, borderWidth: 1.5 }]}>
                        {picked ? (
                          <Text variant="caption" color={colors.onAccent} style={styles.badgeText}>
                            {index + 1}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.flex}>
                        <Text variant="callout" numberOfLines={2}>
                          {task.title}
                        </Text>
                        {task.dueDate ? (
                          <View style={styles.meta}>
                            <Icon name="calendar" size={12} color={colors.textTertiary} />
                            <Text variant="caption" tone="tertiary">
                              {formatRelativeDay(task.dueDate, today)}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </PressableScale>
                  );
                })}
              </View>
            )}
            <QuickAdd
              placeholder="Add a task to pick"
              onSubmit={async (title) => {
                const created = await addTask(db, { title, dueDate: today });
                setPicks((p) => (p.length < CHECKIN_LIMITS.picksMax ? [...p, created.id] : p));
              }}
            />
          </FormSection>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: space.xl, gap: space.xxl },
  energyRow: { flexDirection: 'row', gap: space.sm },
  energy: { flex: 1, alignItems: 'center', gap: space.xs, paddingVertical: space.md, borderRadius: radius.md + 2, borderWidth: 1.5 },
  list: { gap: space.sm },
  pick: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md + 2, borderWidth: 1.5 },
  badge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontWeight: '600' },
  flex: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
