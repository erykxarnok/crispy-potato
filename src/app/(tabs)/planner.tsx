import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { DatePickerSheet } from '@/components/pickers/DatePickerSheet';
import { Timeline, minuteToY, type TimelineBlock } from '@/components/planner/Timeline';
import { NextBlockCard } from '@/components/planner/NextBlockCard';
import { DEFAULT_BLOCK_MINUTES, UnscheduledSheet } from '@/components/planner/UnscheduledSheet';
import { WeekStrip } from '@/components/planner/WeekStrip';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { SCREEN_GUTTER, Screen } from '@/components/ui/Screen';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { listBlocksInRange, listTaskIdsScheduledFrom } from '@/data/blocksRepo';
import {
  findOverlappingIds,
  layoutBlocks,
  scheduledMinutes,
  suggestBlockStart,
  timelineRange,
  type TimeBlock,
} from '@/domain/planner';
import { rankTasks, type Task } from '@/domain/tasks';
import { blockTitle } from '@/domain/today';
import { useFocusLauncher } from '@/hooks/useFocusLauncher';
import { useLookup } from '@/hooks/useLookup';
import { withAlpha } from '@/lib/color';
import { addDays, formatDuration, formatLongDate, formatMonthName, formatMonthYear, formatRelativeDay, minuteOfDay, startOfWeek, type DayKey } from '@/lib/dates';
import { haptics } from '@/services/haptics';
import { addBlock } from '@/state/actions';
import { useClock } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useLiveQuery } from '@/state/liveQuery';
import { useBlocks, useCategories, useTasks } from '@/state/queries';
import { useSettings } from '@/state/settingsStore';
import { useTimerStore } from '@/state/timerStore';
import { useTheme } from '@/theme/theme';
import { elevation, radius, space } from '@/theme/tokens';

/** Vertical padding inside the timeline card. */
const CARD_PAD = space.lg;
/** Room kept below the focus point (now, or the first block) before the timeline scrolls to it. */
const VISIBLE_MARGIN = 120;

export default function PlannerScreen() {
  const db = useDatabase();
  const router = useRouter();
  const launchFocus = useFocusLauncher();
  const timerStatus = useTimerStore((s) => s.state.status);
  const timerTaskId = useTimerStore((s) => s.state.taskId);
  const { colors, scheme } = useTheme();
  const settings = useSettings();
  const { now, today } = useClock();
  const [date, setDate] = useState<DayKey>(today);
  const [sheet, setSheet] = useState<'date' | 'unscheduled' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isToday = date === today;
  // Narrow phones (320 pt): smaller buttons and a short month so the header row never truncates.
  const compact = useWindowDimensions().width < 360;
  const headerButton = compact ? 36 : 40;
  const isPast = date < today;
  const nowMinute = minuteOfDay(now);

  const blocksQuery = useBlocks(date);
  const tasksQuery = useTasks();
  const tasks = useLookup(tasksQuery.data);
  const categories = useLookup(useCategories().data);

  const weekStart = startOfWeek(date, settings.weekStartsOn);
  const weekQuery = useLiveQuery(['blocks'], `week-busy:${weekStart}`, async (d) => {
    const blocks = await listBlocksInRange(d, weekStart, addDays(weekStart, 6));
    return new Set(blocks.map((b) => b.date));
  });
  const scheduledQuery = useLiveQuery(['blocks'], `scheduled-from:${today}`, (d) => listTaskIdsScheduledFrom(d, today));

  const blocks = useMemo(() => blocksQuery.data ?? [], [blocksQuery.data]);
  const range = timelineRange(blocks, settings.dayStartHour, settings.dayEndHour, isToday ? nowMinute : null);
  const layout = useMemo(() => layoutBlocks(blocks), [blocks]);
  const overlapping = useMemo(() => findOverlappingIds(blocks), [blocks]);
  const total = scheduledMinutes(blocks);

  const items: TimelineBlock[] = blocks.map((block) => {
    const task = block.taskId ? tasks.get(block.taskId) : undefined;
    const category = task?.categoryId ? categories.get(task.categoryId) : undefined;
    // Quadrant pastel first (the app's colour language), then the category tint, then sky.
    const tone = task?.quadrant
      ? colors.quadrant[task.quadrant]
      : category
        ? { fg: category.color, soft: withAlpha(category.color, scheme === 'dark' ? 0.24 : 0.16) }
        : { fg: colors.pastel.sky.ink, soft: colors.pastel.sky.bg };
    return {
      block,
      title: blockTitle(block, tasks),
      color: category?.color ?? tone.fg,
      soft: tone.soft,
      done: task ? task.completedAt !== null : false,
    };
  });

  // The block to surface above the timeline: the live or next one today, the first one on other days.
  const nextBlock = useMemo(() => {
    const sorted = [...blocks].sort((a, b) => a.startMinute - b.startMinute);
    return isToday ? sorted.find((b) => b.endMinute > nowMinute) : sorted[0];
  }, [blocks, isToday, nowMinute]);

  const unscheduled = useMemo(() => {
    const scheduled = scheduledQuery.data ?? new Set<string>();
    return rankTasks(tasksQuery.data ?? [], { today }).filter((t) => !scheduled.has(t.id));
  }, [scheduledQuery.data, tasksQuery.data, today]);

  // Once per date, bring "now" (today) or the first block into view. When it is already visible
  // from the top, stay at the top so the next-block card above the timeline remains on screen.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [timelineY, setTimelineY] = useState<number | null>(null);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const scrolledFor = useRef<string | null>(null);
  const loaded = blocksQuery.data !== undefined;
  useEffect(() => {
    if (timelineY === null || viewportHeight === null || !loaded || scrolledFor.current === date) return;
    scrolledFor.current = date;
    const focusMinute = isToday
      ? nowMinute
      : blocks.length > 0
        ? Math.min(...blocks.map((b) => b.startMinute))
        : settings.dayStartHour * 60;
    const yOf = (minute: number) => timelineY + CARD_PAD + minuteToY(Math.max(range.startMinute, minute), range.startMinute);
    const visibleFromTop = yOf(focusMinute) + VISIBLE_MARGIN <= viewportHeight;
    const y = visibleFromTop ? 0 : yOf(focusMinute - (isToday ? 60 : 30)) - space.md;
    scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: false });
  }, [timelineY, viewportHeight, loaded, date, isToday, nowMinute, blocks, range.startMinute, settings.dayStartHour]);

  const goTo = (day: DayKey) => {
    setNotice(null);
    setDate(day);
  };

  const openBlock = (block: TimeBlock) => router.push({ pathname: '/block-editor', params: { id: block.id } });
  const newBlockAt = (minute: number, taskId?: string) =>
    router.push({ pathname: '/block-editor', params: { date, start: String(minute), ...(taskId ? { taskId } : {}) } });

  const suggestStart = (duration: number) =>
    suggestBlockStart(blocks, duration, {
      isToday,
      nowMinute,
      dayStartHour: settings.dayStartHour,
      dayEndHour: settings.dayEndHour,
    });
  const newBlockSuggested = () => newBlockAt(suggestStart(60));

  const quickSchedule = async (task: Task) => {
    const duration = task.estimatedMinutes ?? DEFAULT_BLOCK_MINUTES;
    const start = suggestStart(duration);
    try {
      await addBlock(db, { date, startMinute: start, endMinute: Math.min(start + duration, 24 * 60), taskId: task.id });
      haptics.success();
      setNotice(`Scheduled “${task.title}”.`);
    } catch {
      haptics.warning();
      setNotice(`Could not schedule “${task.title}”.`);
    }
  };

  const dayLabel = formatRelativeDay(date, today);
  const conflictCount = overlapping.size;

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <PressableScale
          style={styles.flex}
          activeScale={0.99}
          activeOpacity={0.6}
          onPress={() => setSheet('date')}
          accessibilityLabel={`${formatLongDate(date)}. Choose a date`}>
          <Text variant="subhead" tone={isToday ? 'accent' : 'secondary'}>
            {dayLabel}
          </Text>
          <View style={styles.monthRow}>
            <Text variant="title1" accessibilityRole="header" numberOfLines={1} style={styles.shrink}>
              {date.slice(0, 4) === today.slice(0, 4) ? formatMonthName(date, compact) : formatMonthYear(date, true)}
            </Text>
            <Icon name="chevronDown" size={18} color={colors.textTertiary} strokeWidth={2.2} />
          </View>
        </PressableScale>
        {!isToday ? (
          <PressableScale
            onPress={() => goTo(today)}
            style={[styles.todayPill, compact && styles.todayPillCompact, { backgroundColor: colors.selected.bg }]}
            accessibilityLabel="Go to today">
            <Text variant="subhead" color={colors.selected.ink}>
              Today
            </Text>
          </PressableScale>
        ) : null}
        <IconButton icon="chevronLeft" variant="circle" size={headerButton} iconSize={18} accessibilityLabel="Previous day" onPress={() => goTo(addDays(date, -1))} />
        <IconButton icon="chevronRight" variant="circle" size={headerButton} iconSize={18} accessibilityLabel="Next day" onPress={() => goTo(addDays(date, 1))} />
        <IconButton icon="plus" variant="pink" size={headerButton} iconSize={19} accessibilityLabel="New time block" onPress={newBlockSuggested} />
      </View>

      <WeekStrip selected={date} today={today} weekStartsOn={settings.weekStartsOn} busy={weekQuery.data ?? new Set()} onSelect={goTo} />

      <View style={styles.summary}>
        <View style={styles.summaryText}>
          <Icon name="clock" size={15} color={colors.textTertiary} />
          <Text variant="footnote" tone="secondary" numberOfLines={2} style={styles.shrink}>
            {blocks.length === 0
              ? 'Nothing planned · tap a time to add a block'
              : `${formatDuration(total)} planned · ${blocks.length} ${blocks.length === 1 ? 'block' : 'blocks'}`}
          </Text>
          {conflictCount > 0 ? (
            <View style={[styles.conflict, { backgroundColor: colors.warningSoft }]} accessibilityLabel={`${conflictCount} blocks overlap`}>
              <Icon name="alert" size={12} color={colors.warning} strokeWidth={2.2} />
              <Text variant="caption" tone="warning">
                {conflictCount} overlap
              </Text>
            </View>
          ) : null}
        </View>
        {!isPast ? (
          <PressableScale
            onPress={() => setSheet('unscheduled')}
            style={[styles.unscheduled, { backgroundColor: unscheduled.length > 0 ? colors.selected.bg : colors.surface }]}
            accessibilityLabel={`${unscheduled.length} unscheduled tasks`}
            accessibilityHint="Opens the list of open tasks without a time block">
            <Icon name="inbox" size={14} color={unscheduled.length > 0 ? colors.selected.ink : colors.textSecondary} strokeWidth={2} />
            <Text variant="caption" color={unscheduled.length > 0 ? colors.selected.ink : colors.textSecondary} style={styles.tabular}>
              {unscheduled.length > 0 ? `${unscheduled.length} to plan` : 'All planned'}
            </Text>
          </PressableScale>
        ) : null}
      </View>
      {notice ? (
        <Text variant="caption" tone="success" accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}
    </View>
  );

  return (
    <Screen
      withTabBar
      header={header}
      scrollRef={scrollRef}
      scrollProps={{ onLayout: (e) => setViewportHeight(e.nativeEvent.layout.height) }}
      contentStyle={styles.content}>
      {nextBlock && !isPast ? (
        <NextBlockCard
          label={isToday ? 'Next block' : 'First block'}
          date={date}
          block={nextBlock}
          title={blockTitle(nextBlock, tasks)}
          live={isToday && nextBlock.startMinute <= nowMinute}
          onFocus={isToday ? () => void launchFocus(nextBlock.taskId) : undefined}
          timer={timerStatus === 'idle' ? 'idle' : timerTaskId !== null && timerTaskId === nextBlock.taskId ? 'this-task' : 'other-task'}
          onOpen={() => openBlock(nextBlock)}
        />
      ) : null}
      {blocksQuery.error ? (
        <ErrorState message={blocksQuery.error.message} />
      ) : !loaded ? (
        <LoadingState />
      ) : (
        <View
          onLayout={(e) => setTimelineY(e.nativeEvent.layout.y)}
          style={[
            styles.timelineCard,
            { backgroundColor: colors.surface },
            scheme === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border } : elevation(colors, 1),
          ]}>
          <Timeline
            items={items}
            layout={layout}
            overlapping={overlapping}
            startMinute={range.startMinute}
            endMinute={range.endMinute}
            nowMinute={isToday ? nowMinute : null}
            onPressSlot={(minute) => newBlockAt(minute)}
            onPressBlock={openBlock}
          />
        </View>
      )}

      <DatePickerSheet
        visible={sheet === 'date'}
        value={date}
        today={today}
        title="Go to date"
        allowClear={false}
        onChange={(d) => d && goTo(d)}
        onClose={() => setSheet(null)}
      />
      <UnscheduledSheet
        visible={sheet === 'unscheduled'}
        tasks={unscheduled}
        dayLabel={dayLabel}
        onClose={() => setSheet(null)}
        onQuickSchedule={(t) => void quickSchedule(t)}
        onChooseTime={(t) => {
          setSheet(null);
          newBlockAt(suggestStart(t.estimatedMinutes ?? DEFAULT_BLOCK_MINUTES), t.id);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: SCREEN_GUTTER, paddingTop: space.lg, paddingBottom: space.sm, gap: space.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  todayPill: { paddingHorizontal: space.md, paddingVertical: space.xs + 2, borderRadius: radius.pill, marginRight: space.xs },
  todayPillCompact: { paddingHorizontal: space.sm + 2, marginRight: 0 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  summaryText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  conflict: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill },
  unscheduled: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: space.md, paddingVertical: space.xs + 3, borderRadius: radius.pill },
  tabular: { fontVariant: ['tabular-nums'] },
  content: { paddingTop: space.sm, gap: space.lg },
  timelineCard: { borderRadius: radius.lg, paddingVertical: CARD_PAD, paddingRight: space.md, paddingLeft: space.xs },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  shrink: { flexShrink: 1 },
});
