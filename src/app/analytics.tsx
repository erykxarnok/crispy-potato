import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ColumnChart, type ChartReference, type ColumnDatum } from '@/components/analytics/ColumnChart';
import { DailyTable } from '@/components/analytics/DailyTable';
import { FocusedTaskTiles } from '@/components/analytics/FocusedTaskTiles';
import { MonthResultCard } from '@/components/analytics/MonthResultCard';
import { StreakCard } from '@/components/analytics/StreakCard';
import { WeekSummaryCard, type WeekStat } from '@/components/analytics/WeekSummaryCard';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StackHeader } from '@/components/ui/StackHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { UnderlineTabs } from '@/components/ui/UnderlineTabs';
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
  type FocusSession,
} from '@/domain/analytics';
import { monthlyVerdict, mostFocusedTasks, weekActivity } from '@/domain/insights';
import { average } from '@/lib/chart';
import {
  addDays,
  diffDays,
  endOfDayMs,
  formatDuration,
  formatHourLabel,
  formatMonthName,
  formatShortDate,
  fromDayKey,
  startOfDayMs,
  startOfMonth,
  weekdayShort,
  type DayKey,
} from '@/lib/dates';
import { useToday } from '@/state/clock';
import { useLiveQuery } from '@/state/liveQuery';
import { useTasks } from '@/state/queries';
import { useSettings } from '@/state/settingsStore';
import { space } from '@/theme/tokens';

type Range = 7 | 14 | 30;
type InsightsTab = 'overview' | 'trends';
type DueTasks = Parameters<typeof dueCompletionByDay>[0];

const RANGE_OPTIONS = [
  { value: 7, label: '7 days' },
  { value: 14, label: '14 days' },
  { value: 30, label: '30 days' },
] as const;

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'trends', label: 'Trends' },
] as const;

/** Streaks look back this far at most. */
const STREAK_WINDOW = 120;
/** "Most focused" looks at this many recent days. */
const FOCUSED_WINDOW = 30;

/** 2.3, 4, 12: averages keep one decimal while they are small. */
function formatAverage(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return rounded >= 10 || Number.isInteger(rounded) ? String(Math.round(rounded)) : rounded.toFixed(1);
}

export default function AnalyticsScreen() {
  const router = useRouter();
  const today = useToday();
  const { weekStartsOn } = useSettings();
  const [tab, setTab] = useState<InsightsTab>('overview');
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

  const title = (
    <Text variant="display" accessibilityRole="header">
      Performance{'\n'}tracker
    </Text>
  );

  if (!hasEnoughData(allStats)) {
    return (
      <Screen safeTop={false} header={header}>
        {title}
        <EmptyState
          doodle="sprout"
          title="No activity yet"
          message="Complete a task or finish a focus session and your progress will show up here. Everything is calculated on this device from your own data."
          actionLabel="Start a focus session"
          actionIcon="play"
          onAction={() => router.navigate('/focus')}
        />
      </Screen>
    );
  }

  return (
    <Screen safeTop={false} header={header}>
      {title}
      <UnderlineTabs tabs={TABS} value={tab} onChange={setTab} accessibilityLabel="Insights view" />
      {tab === 'overview' ? (
        <Overview
          allStats={allStats}
          statsBetween={statsBetween}
          sessions={sessions}
          tasks={tasks}
          today={today}
          weekStartsOn={weekStartsOn}
          onOpenTask={(id) => router.push({ pathname: '/task-editor', params: { id } })}
        />
      ) : (
        <Trends
          range={range}
          onRangeChange={setRange}
          statsBetween={statsBetween}
          sessions={sessions}
          tasks={tasks}
          today={today}
          weekStartsOn={weekStartsOn}
        />
      )}
    </Screen>
  );
}

interface OverviewProps {
  allStats: readonly DayStats[];
  statsBetween: (start: DayKey, end: DayKey) => DayStats[];
  sessions: readonly FocusSession[];
  tasks: DueTasks;
  today: DayKey;
  weekStartsOn: 0 | 1;
  onOpenTask: (id: string) => void;
}

function Overview({ allStats, statsBetween, sessions, tasks, today, weekStartsOn, onOpenTask }: OverviewProps) {
  // This week vs the same span of last week
  const week = weekWindow(today, weekStartsOn);
  const thisWeek = summarize(statsBetween(week.start, week.end));
  const lastWeek = summarize(statsBetween(week.previousStart, week.previousEnd));
  const weekStats: WeekStat[] = [
    {
      key: 'tasks',
      label: 'Tasks done',
      value: String(thisWeek.tasksCompleted),
      doodle: 'starburst',
      current: thisWeek.tasksCompleted,
      delta: percentChange(thisWeek.tasksCompleted, lastWeek.tasksCompleted),
    },
    {
      key: 'focus',
      label: 'Focus',
      value: formatDuration(thisWeek.focusMinutes),
      doodle: 'candle',
      current: thisWeek.focusMinutes,
      delta: percentChange(thisWeek.focusMinutes, lastWeek.focusMinutes),
    },
    {
      key: 'pomodoros',
      label: 'Pomodoros',
      value: String(thisWeek.pomodoros),
      doodle: 'brain',
      current: thisWeek.pomodoros,
      delta: percentChange(thisWeek.pomodoros, lastWeek.pomodoros),
    },
  ];

  const verdict = monthlyVerdict(dueCompletionByDay(tasks, startOfMonth(today), today));
  const focusedFrom = startOfDayMs(addDays(today, -(FOCUSED_WINDOW - 1)));
  const focused = mostFocusedTasks(sessions.filter((s) => s.endedAt >= focusedFrom));

  return (
    <>
      <WeekSummaryCard stats={weekStats} daysElapsed={diffDays(week.start, today) + 1} />

      <View style={styles.section}>
        <Text variant="title3" align="center" accessibilityRole="header">
          Your result
        </Text>
        <MonthResultCard verdict={verdict} monthName={formatMonthName(today)} />
        <StreakCard streak={currentStreak(allStats, today)} weekFocusMinutes={thisWeek.focusMinutes} dots={weekActivity(allStats, today, weekStartsOn)} />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Most focused" detail={`Last ${FOCUSED_WINDOW} days`} />
        {focused.length > 0 ? (
          <FocusedTaskTiles tasks={focused} onOpen={onOpenTask} />
        ) : (
          <Card>
            <Text variant="footnote" tone="secondary">
              Choose a task before you start a focus session and the tasks you spend the most time on will show up here.
            </Text>
          </Card>
        )}
      </View>
    </>
  );
}

interface TrendsProps {
  range: Range;
  onRangeChange: (range: Range) => void;
  statsBetween: (start: DayKey, end: DayKey) => DayStats[];
  sessions: readonly FocusSession[];
  tasks: DueTasks;
  today: DayKey;
  weekStartsOn: 0 | 1;
}

function Trends({ range, onRangeChange, statsBetween, sessions, tasks, today, weekStartsOn }: TrendsProps) {
  const rangeStart = addDays(today, -(range - 1));
  const rangeStats = statsBetween(rangeStart, today);
  const rangeSummary = summarize(rangeStats);
  const rangeSessions = sessions.filter((s) => s.endedAt >= startOfDayMs(rangeStart));
  const completion = dueCompletionByDay(tasks, rangeStart, today);
  const overallRate = overallDueCompletion(completion);
  const peak = peakFocusHour(rangeSessions);
  const hours = focusByHour(rangeSessions);
  const finishedRate = focusCompletionRate(rangeSessions);

  const focusAvg = average(rangeStats.map((d) => d.focusMinutes));
  const tasksAvg = average(rangeStats.map((d) => d.tasksCompleted));
  const focusRef: ChartReference = {
    value: focusAvg,
    label: `Avg ${formatDuration(focusAvg)}`,
    accessibilityLabel: `Daily average: ${formatDuration(focusAvg)} of focus`,
  };
  const tasksRef: ChartReference = {
    value: tasksAvg,
    label: `Avg ${formatAverage(tasksAvg)}`,
    accessibilityLabel: `Daily average: ${formatAverage(tasksAvg)} tasks`,
  };
  const overallPct = overallRate === null ? null : Math.round(overallRate * 100);
  const rateRef: ChartReference | null =
    overallPct === null
      ? null
      : { value: overallPct, label: `Overall ${overallPct}%`, accessibilityLabel: `Overall: ${overallPct} percent of due tasks done` };

  const axisLabel = (day: DayKey) => (range === 7 ? weekdayShort(day) : String(fromDayKey(day).getDate()));
  const showAxisLabel = (i: number, count: number) => range === 7 || (count - 1 - i) % (range === 14 ? 2 : 5) === 0;

  const dayColumns = (pick: (d: DayStats) => number): ColumnDatum[] =>
    rangeStats.map((d, i) => ({
      key: d.day,
      label: axisLabel(d.day),
      longLabel: d.day === today ? 'Today' : formatShortDate(d.day),
      value: pick(d),
      showLabel: showAxisLabel(i, rangeStats.length),
    }));

  const rateColumns: ColumnDatum[] = completion.map((c, i) => ({
    key: c.day,
    label: axisLabel(c.day),
    longLabel: `${c.day === today ? 'Today' : formatShortDate(c.day)}${c.due > 0 ? ` · ${c.done} of ${c.due} due` : ' · nothing due'}`,
    value: c.rate === null ? 0 : Math.round(c.rate * 100),
    valueLabel: c.rate === null ? 'No tasks due' : undefined,
    showLabel: showAxisLabel(i, completion.length),
  }));

  const hourColumns: ColumnDatum[] = hours.map((h) => ({
    key: String(h.hour),
    label: formatHourLabel(h.hour).replace(':00', ''),
    longLabel: `${formatHourLabel(h.hour)} – ${formatHourLabel((h.hour + 1) % 24)}`,
    value: h.minutes,
    showLabel: h.hour % 6 === 0,
  }));

  return (
    <>
      <SegmentedControl accessibilityLabel="Time range" options={RANGE_OPTIONS} value={range} onChange={(v) => onRangeChange(v as Range)} />

      <Card style={styles.chartCard}>
        <ChartTitle
          title="Focus consistency"
          summary={`${formatDuration(rangeSummary.focusMinutes)} in ${range} days · ${rangeSummary.pomodoros} ${rangeSummary.pomodoros === 1 ? 'pomodoro' : 'pomodoros'}`}
        />
        <ColumnChart key={`focus-${range}`} data={dayColumns((d) => d.focusMinutes)} format={formatDuration} unit="of focus" reference={focusRef} />
      </Card>

      <Card style={styles.chartCard}>
        <ChartTitle
          title="Tasks completed"
          summary={`${rangeSummary.tasksCompleted} done · ${rangeSummary.activeDays} active ${rangeSummary.activeDays === 1 ? 'day' : 'days'}`}
        />
        <ColumnChart
          key={`tasks-${range}`}
          data={dayColumns((d) => d.tasksCompleted)}
          format={(v) => `${v} ${v === 1 ? 'task' : 'tasks'}`}
          shortFormat={String}
          unit="completed"
          reference={tasksRef}
        />
      </Card>

      <Card style={styles.chartCard}>
        <ChartTitle
          title="Completion rate"
          summary={overallPct === null ? 'No tasks were due in this period' : `${overallPct}% of due tasks done`}
        />
        {overallPct === null ? (
          <Text variant="footnote" tone="secondary">
            Give tasks a due date to see how many you finish on time.
          </Text>
        ) : (
          <ColumnChart key={`rate-${range}`} data={rateColumns} format={(v) => `${v}%`} unit="of due tasks done" maxValue={100} reference={rateRef} />
        )}
      </Card>

      <Card style={styles.chartCard}>
        <ChartTitle
          title="When you focus"
          summary={peak === null ? 'No focus sessions in this period' : `Most focus starts around ${formatHourLabel(peak)}`}
        />
        {peak === null ? (
          <Text variant="footnote" tone="secondary">
            Finish a few focus sessions to find your best hours.
          </Text>
        ) : (
          <>
            <ColumnChart key={`hours-${range}`} data={hourColumns} format={formatDuration} unit="of focus" defaultIndex={peak} height={110} />
            {finishedRate !== null ? (
              <Text variant="caption" tone="tertiary">
                {Math.round(finishedRate * 100)}% of focus sessions in this period ran their full length.
              </Text>
            ) : null}
          </>
        )}
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Daily breakdown" />
        <DailyTable stats={rangeStats} completion={completion} today={today} />
        <Text variant="caption" tone="tertiary">
          “Done” is the share of tasks due that day that are completed. Focus time counts every focus session, including ones ended early after at
          least a minute. Weeks start on {weekStartsOn === 1 ? 'Monday' : 'Sunday'}.
        </Text>
      </View>
    </>
  );
}

function ChartTitle({ title, summary }: { title: string; summary: string }) {
  return (
    <View style={styles.chartTitle}>
      <Text variant="title2" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="footnote" tone="secondary">
        {summary}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.md },
  chartCard: { gap: space.md },
  chartTitle: { gap: 2 },
});
