import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { DatePickerSheet } from '@/components/pickers/DatePickerSheet';
import { Timeline, minuteToY, type TimelineBlock } from '@/components/planner/Timeline';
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
import { useLookup } from '@/hooks/useLookup';
import { withAlpha } from '@/lib/color';
import { addDays, formatDuration, formatLongDate, formatMonthYear, formatRelativeDay, minuteOfDay, startOfWeek, type DayKey } from '@/lib/dates';
import { haptics } from '@/services/haptics';
import { addBlock } from '@/state/actions';
import { useClock } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useLiveQuery } from '@/state/liveQuery';
import { useBlocks, useCategories, useTasks } from '@/state/queries';
import { useSettings } from '@/state/settingsStore';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

export default function PlannerScreen() {
  const db = useDatabase();
  const router = useRouter();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const settings = useSettings();
  const { now, today } = useClock();
  const [date, setDate] = useState<DayKey>(today);
  const [sheet, setSheet] = useState<'date' | 'unscheduled' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isToday = date === today;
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
    const color = category?.color ?? (task?.quadrant ? colors.quadrant[task.quadrant].fg : colors.accent);
    return {
      block,
      title: blockTitle(block, tasks),
      color,
      soft: withAlpha(color, 0.13),
      done: task ? task.completedAt !== null : false,
    };
  });

  const unscheduled = useMemo(() => {
    const scheduled = scheduledQuery.data ?? new Set<string>();
    return rankTasks(tasksQuery.data ?? [], { today }).filter((t) => !scheduled.has(t.id));
  }, [scheduledQuery.data, tasksQuery.data, today]);

  // Scroll the timeline to "now" (today) or to the first block / start of the day once per date.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [timelineY, setTimelineY] = useState<number | null>(null);
  const scrolledFor = useRef<string | null>(null);
  const loaded = blocksQuery.data !== undefined;
  useEffect(() => {
    if (timelineY === null || !loaded || scrolledFor.current === date) return;
    scrolledFor.current = date;
    const target = isToday
      ? Math.max(range.startMinute, nowMinute - 60)
      : blocks.length > 0
        ? Math.min(...blocks.map((b) => b.startMinute)) - 30
        : settings.dayStartHour * 60;
    const y = timelineY + minuteToY(Math.max(range.startMinute, target), range.startMinute) - space.md;
    scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: false });
  }, [timelineY, loaded, date, isToday, nowMinute, blocks, range.startMinute, settings.dayStartHour]);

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
          <Text variant="overline" tone={isToday ? 'accent' : 'tertiary'}>
            {dayLabel}
          </Text>
          <View style={styles.monthRow}>
            <Text variant="title1" accessibilityRole="header" numberOfLines={1} style={styles.shrink}>
              {formatMonthYear(date, width < 380 || (!isToday && width < 430))}
            </Text>
            <Icon name="chevronDown" size={18} color={colors.textTertiary} strokeWidth={2.2} />
          </View>
        </PressableScale>
        {!isToday ? (
          <PressableScale
            onPress={() => goTo(today)}
            style={[styles.todayPill, { backgroundColor: colors.accentSoft }]}
            accessibilityLabel="Go to today">
            <Text variant="subhead" tone="accent">
              Today
            </Text>
          </PressableScale>
        ) : null}
        <IconButton icon="chevronLeft" variant="filled" size={36} iconSize={18} accessibilityLabel="Previous day" onPress={() => goTo(addDays(date, -1))} />
        <IconButton icon="chevronRight" variant="filled" size={36} iconSize={18} accessibilityLabel="Next day" onPress={() => goTo(addDays(date, 1))} />
        <IconButton icon="plus" variant="accent" size={36} iconSize={20} accessibilityLabel="New time block" onPress={newBlockSuggested} />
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
            style={[styles.unscheduled, { backgroundColor: unscheduled.length > 0 ? colors.text : colors.surfaceMuted }]}
            accessibilityLabel={`${unscheduled.length} unscheduled tasks`}
            accessibilityHint="Opens the list of open tasks without a time block">
            <Icon name="inbox" size={14} color={unscheduled.length > 0 ? colors.background : colors.textTertiary} strokeWidth={2} />
            <Text variant="caption" color={unscheduled.length > 0 ? colors.background : colors.textTertiary} style={styles.tabular}>
              {unscheduled.length}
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
    <Screen withTabBar header={header} scrollRef={scrollRef} contentStyle={styles.content}>
      {blocksQuery.error ? (
        <ErrorState message={blocksQuery.error.message} />
      ) : !loaded ? (
        <LoadingState />
      ) : (
        <View onLayout={(e) => setTimelineY(e.nativeEvent.layout.y)}>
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
  header: { paddingHorizontal: SCREEN_GUTTER, paddingTop: space.md, paddingBottom: space.sm, gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  flex: { flex: 1 },
  todayPill: { paddingHorizontal: space.md, paddingVertical: space.xs + 2, borderRadius: radius.pill, marginRight: space.xs },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  summaryText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  conflict: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill },
  unscheduled: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: space.md, paddingVertical: space.xs + 2, borderRadius: radius.pill },
  tabular: { fontVariant: ['tabular-nums'] },
  content: { paddingTop: space.md, gap: 0 },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  shrink: { flexShrink: 1 },
});
