import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ColumnChart, type ColumnDatum } from '@/components/analytics/ColumnChart';
import { DailyTable } from '@/components/analytics/DailyTable';
import { StatTile } from '@/components/analytics/StatTile';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StackHeader } from '@/components/ui/StackHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { listSessionsBetween } from '@/data/sessionsRepo';
import { listCompletionTimes } from '@/data/tasksRepo';
import {
  buildDailyStats,
  currentStreak,
  dueCompletionByDay,
  focusByHour,
  focusCompletionRate,
  hasEnoughData,
  overallDueCompletion,
  peakFocusHour,
  percentChange,
  summarize,
  weekWindow,
  type DayStats,
} from '@/domain/analytics';
import { completionRatio, selectTodayTasks } from '@/domain/tasks';
import {
  addDays,
  diffDays,
  endOfDayMs,
  formatDuration,
  formatHourLabel,
  formatShortDate,
  fromDayKey,
  startOfDayMs,
  weekdayShort,
  type DayKey,
} from '@/lib/dates';
import { useToday } from '@/state/clock';
import { useLiveQuery } from '@/state/liveQuery';
import { useTasks } from '@/state/queries';
import { useSettings } from '@/state/settingsStore';
import { space } from '@/theme/tokens';

type Range = 7 | 14 | 30;
const RANGE_OPTIONS = [
  { value: 7, label: '7 days' },
  { value: 14, label: '14 days' },
  { value: 30, label: '30 days' },
] as const;

/** Streaks look back this far at most. */
const STREAK_WINDOW = 120;

export default function AnalyticsScreen() {
  const router = useRouter();
  const today = useToday();
  const { weekStartsOn } = useSettings();
  const [range, setRange] = useState<Range>(7);

  // One query covers the longest window anything on this screen needs.
  const from = addDays(today, -(STREAK_WINDOW - 1));
  const query = useLiveQuery(['tasks', 'sessions'], `analytics:${from}:${today}`, async (db) => {
    const [completions, sessions] = await Promise.all([
      listCompletionTimes(db, startOfDayMs(from), endOfDayMs(today)),
      listSessionsBetween(db, startOfDayMs(from), endOfDayMs(today)),
    ]);
    return { completions, sessions };
  });
  const tasksQuery = useTasks();

  const header = <StackHeader title="Insights" />;
  if (query.error || tasksQuery.error) {
    return (
      <Screen safeTop={false} header={header}>
        <ErrorState message={(query.error ?? tasksQuery.error)?.message ?? 'Could not load your stats.'} />
      </Screen>
    );
  }
  if (!query.data || !tasksQuery.data) {
    return (
      <Screen safeTop={false} header={header}>
        <LoadingState />
      </Screen>
    );
  }

  const { completions, sessions } = query.data;
  const tasks = tasksQuery.data;
  const allStats = buildDailyStats(from, today, completions, sessions);
  const statsBetween = (start: DayKey, end: DayKey) => allStats.filter((d) => d.day >= start && d.day <= end);

  if (!hasEnoughData(allStats)) {
    return (
      <Screen safeTop={false} header={header}>
        <EmptyState
          icon="chart"
          title="No activity yet"
          message="Complete a task or finish a focus session and your progress will show up here. Everything is calculated on this device from your own data."
          actionLabel="Start a focus session"
          onAction={() => router.navigate('/focus')}
        />
      </Screen>
    );
  }

  // Today
  const todayStats = allStats[allStats.length - 1];
  const todaySelection = selectTodayTasks(tasks, today);
  const todayRatio = completionRatio(todaySelection.done.length, todaySelection.open.length);
  const todayTotal = todaySelection.done.length + todaySelection.open.length;

  // This week vs the same span of last week
  const week = weekWindow(today, weekStartsOn);
  const thisWeek = summarize(statsBetween(week.start, week.end));
  const lastWeek = summarize(statsBetween(week.previousStart, week.previousEnd));
  const weekSessions = sessions.filter((s) => s.endedAt >= startOfDayMs(week.start));
  const weekFocusRate = focusCompletionRate(weekSessions);
  const streak = currentStreak(allStats, today);
  const weekDays = diffDays(week.start, today) + 1;

  // Trends for the selected range
  const rangeStart = addDays(today, -(range - 1));
  const rangeStats = statsBetween(rangeStart, today);
  const rangeSummary = summarize(rangeStats);
  const rangeSessions = sessions.filter((s) => s.endedAt >= startOfDayMs(rangeStart));
  const completion = dueCompletionByDay(tasks, rangeStart, today);
  const overallRate = overallDueCompletion(completion);
  const peak = peakFocusHour(rangeSessions);
  const hours = focusByHour(rangeSessions);

  const dayColumns = (pick: (d: DayStats) => number): ColumnDatum[] =>
    rangeStats.map((d, i) => ({
      key: d.day,
      label: range === 7 ? weekdayShort(d.day) : String(fromDayKey(d.day).getDate()),
      longLabel: d.day === today ? 'Today' : formatShortDate(d.day),
      value: pick(d),
      showLabel: range === 7 || (rangeStats.length - 1 - i) % (range === 14 ? 2 : 5) === 0,
    }));

  const rateColumns: ColumnDatum[] = completion.map((c, i) => ({
    key: c.day,
    label: range === 7 ? weekdayShort(c.day) : String(fromDayKey(c.day).getDate()),
    longLabel: `${c.day === today ? 'Today' : formatShortDate(c.day)}${c.due > 0 ? ` · ${c.done} of ${c.due} due` : ' · nothing due'}`,
    value: c.rate === null ? 0 : Math.round(c.rate * 100),
    valueLabel: c.rate === null ? 'No tasks due' : undefined,
    showLabel: range === 7 || (completion.length - 1 - i) % (range === 14 ? 2 : 5) === 0,
  }));

  const hourColumns: ColumnDatum[] = hours.map((h) => ({
    key: String(h.hour),
    label: formatHourLabel(h.hour).replace(':00', ''),
    longLabel: `${formatHourLabel(h.hour)} – ${formatHourLabel((h.hour + 1) % 24)}`,
    value: h.minutes,
    showLabel: h.hour % 6 === 0,
  }));

  return (
    <Screen safeTop={false} header={header}>
      <View style={styles.section}>
        <SectionHeader title="Today" />
        <View style={styles.grid}>
          <StatTile icon="check" label="Tasks completed" value={String(todayStats.tasksCompleted)} />
          <StatTile icon="focus" label="Focus time" value={formatDuration(todayStats.focusMinutes)} detail={`${todayStats.pomodoros} ${todayStats.pomodoros === 1 ? 'pomodoro' : 'pomodoros'}`} />
        </View>
        <Card style={styles.cardGap}>
          <View style={styles.meterHead}>
            <Text variant="subhead">Today’s list</Text>
            <Text variant="subhead" tone="secondary" style={styles.tabular}>
              {todayTotal === 0 ? 'Nothing due' : `${todaySelection.done.length} of ${todayTotal} done`}
            </Text>
          </View>
          <ProgressBar progress={todayRatio} label={`Today's completion: ${Math.round(todayRatio * 100)} percent`} />
          <Text variant="caption" tone="tertiary">
            Tasks due today or overdue, plus everything you completed today.
          </Text>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="This week" detail={weekDays === 7 ? undefined : `${weekDays} of 7 days`} />
        <View style={styles.grid}>
          <StatTile
            label="Tasks completed"
            value={String(thisWeek.tasksCompleted)}
            delta={{ percent: percentChange(thisWeek.tasksCompleted, lastWeek.tasksCompleted), period: 'last week' }}
          />
          <StatTile
            label="Focus time"
            value={formatDuration(thisWeek.focusMinutes)}
            delta={{ percent: percentChange(thisWeek.focusMinutes, lastWeek.focusMinutes), period: 'last week' }}
          />
          <StatTile
            label="Pomodoros"
            value={String(thisWeek.pomodoros)}
            detail={weekFocusRate === null ? 'No sessions yet' : `${Math.round(weekFocusRate * 100)}% finished in full`}
          />
          <StatTile label="Streak" value={`${streak} ${streak === 1 ? 'day' : 'days'}`} detail={streak > 0 ? 'Days in a row' : 'Finish a task to start one'} />
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Trends" />
        <SegmentedControl accessibilityLabel="Time range" options={RANGE_OPTIONS} value={range} onChange={(v) => setRange(v as Range)} />

        <Card>
          <ChartTitle title="Focus time per day" summary={`${formatDuration(rangeSummary.focusMinutes)} total · ${rangeSummary.pomodoros} ${rangeSummary.pomodoros === 1 ? 'pomodoro' : 'pomodoros'}`} />
          <ColumnChart key={`focus-${range}`} data={dayColumns((d) => d.focusMinutes)} format={formatDuration} unit="of focus" tickFormat={(v) => (v >= 60 && v % 60 === 0 ? `${v / 60}h` : String(v))} />
        </Card>

        <Card>
          <ChartTitle title="Tasks completed per day" summary={`${rangeSummary.tasksCompleted} total · ${rangeSummary.activeDays} active ${rangeSummary.activeDays === 1 ? 'day' : 'days'}`} />
          <ColumnChart key={`tasks-${range}`} data={dayColumns((d) => d.tasksCompleted)} format={(v) => `${v} ${v === 1 ? 'task' : 'tasks'}`} unit="completed" />
        </Card>

        <Card>
          <ChartTitle
            title="Daily completion rate"
            summary={overallRate === null ? 'No tasks were due in this period' : `${Math.round(overallRate * 100)}% of due tasks done`}
          />
          {overallRate === null ? (
            <Text variant="footnote" tone="tertiary">
              Give tasks a due date to see how many you finish on time.
            </Text>
          ) : (
            <ColumnChart key={`rate-${range}`} data={rateColumns} format={(v) => `${v}%`} unit="of due tasks done" maxValue={100} tickFormat={(v) => `${v}%`} />
          )}
        </Card>

        <Card>
          <ChartTitle
            title="When you focus"
            summary={peak === null ? 'No focus sessions in this period' : `Most focus starts around ${formatHourLabel(peak)}`}
          />
          {peak === null ? (
            <Text variant="footnote" tone="tertiary">
              Finish a few focus sessions to find your best hours.
            </Text>
          ) : (
            <ColumnChart key={`hours-${range}`} data={hourColumns} format={formatDuration} unit="of focus" defaultIndex={peak} height={110} />
          )}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Daily breakdown" />
        <DailyTable stats={rangeStats} completion={completion} today={today} />
        <Text variant="caption" tone="tertiary">
          “Done” is the share of tasks due that day that are completed. Focus time counts every focus session, including ones ended early after at least a minute. Weeks start on {weekStartsOn === 1 ? 'Monday' : 'Sunday'}.
        </Text>
      </View>
    </Screen>
  );
}

function ChartTitle({ title, summary }: { title: string; summary: string }) {
  return (
    <View style={styles.chartTitle}>
      <Text variant="calloutStrong" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="caption" tone="tertiary">
        {summary}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between' },
  cardGap: { gap: space.sm },
  tabular: { fontVariant: ['tabular-nums'] },
  chartTitle: { gap: 2, marginBottom: space.sm },
});
