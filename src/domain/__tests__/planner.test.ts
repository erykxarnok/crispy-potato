import {
  activeBlockAt,
  blocksOverlap,
  conflictsWith,
  findFreeSlot,
  findOverlappingIds,
  layoutBlocks,
  scheduledMinutes,
  snapMinute,
  suggestBlockStart,
  timelineRange,
  upcomingBlocks,
  validateBlockInput,
} from '../planner';

const b = (id: string, startMinute: number, endMinute: number) => ({ id, startMinute, endMinute });

describe('planner', () => {
  it('detects overlaps but not touching blocks', () => {
    expect(blocksOverlap(b('a', 540, 600), b('b', 570, 630))).toBe(true);
    expect(blocksOverlap(b('a', 540, 600), b('b', 600, 660))).toBe(false);
    expect(blocksOverlap(b('a', 540, 720), b('b', 600, 630))).toBe(true);
  });

  it('finds every overlapping block id', () => {
    const blocks = [b('a', 540, 600), b('b', 590, 650), b('c', 700, 760), b('d', 480, 900)];
    expect([...findOverlappingIds(blocks)].sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(findOverlappingIds([b('a', 540, 600), b('b', 600, 660)]).size).toBe(0);
  });

  it('reports conflicts for a proposed span, ignoring the block being edited', () => {
    const blocks = [b('a', 540, 600), b('b', 660, 720)];
    expect(conflictsWith({ startMinute: 570, endMinute: 680 }, blocks).map((x) => x.id)).toEqual(['a', 'b']);
    expect(conflictsWith({ startMinute: 545, endMinute: 590 }, blocks, 'a')).toHaveLength(0);
  });

  it('lays out overlapping blocks in columns', () => {
    const layout = layoutBlocks([b('a', 540, 660), b('b', 570, 600), b('c', 600, 630), b('d', 700, 760)]);
    expect(layout.get('a')).toMatchObject({ column: 0, columns: 2 });
    expect(layout.get('b')).toMatchObject({ column: 1, columns: 2 });
    expect(layout.get('c')).toMatchObject({ column: 1, columns: 2 });
    expect(layout.get('d')).toMatchObject({ column: 0, columns: 1 });
  });

  it('counts scheduled time without double counting overlaps', () => {
    expect(scheduledMinutes([])).toBe(0);
    expect(scheduledMinutes([b('a', 540, 600), b('b', 570, 630), b('c', 700, 730)])).toBe(120);
    expect(scheduledMinutes([b('a', 0, 60)])).toBe(60);
  });

  it('finds the first free slot of a given length', () => {
    const blocks = [b('a', 540, 600), b('b', 600, 660), b('c', 690, 720)];
    const opts = { from: 530, dayStart: 480, dayEnd: 1080 };
    expect(findFreeSlot(blocks, 30, opts)).toBe(660);
    expect(findFreeSlot(blocks, 45, opts)).toBe(720);
    expect(findFreeSlot(blocks, 60, { ...opts, from: 0 })).toBe(480);
    expect(findFreeSlot(blocks, 600, opts)).toBeNull();
    expect(findFreeSlot([], 30, { from: 607, dayStart: 480, dayEnd: 1080 })).toBe(615);
  });

  it('validates blocks', () => {
    expect(validateBlockInput({ date: '2026-12-12', startMinute: 540, endMinute: 600, title: 'Deep work' }).ok).toBe(true);
    const r = validateBlockInput({ date: '2026-13-01', startMinute: 600, endMinute: 540 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['date', 'time', 'title']);
    expect(validateBlockInput({ date: '2026-12-12', startMinute: 540, endMinute: 542, taskId: 't1' }).ok).toBe(false);
    expect(validateBlockInput({ date: '2026-12-12', startMinute: 1380, endMinute: 1440, taskId: 't1' }).ok).toBe(true);
  });

  it('finds active and upcoming blocks', () => {
    const blocks = [b('a', 540, 600), b('b', 570, 660), b('c', 700, 760)];
    expect(activeBlockAt(blocks, 580)?.id).toBe('b');
    expect(activeBlockAt(blocks, 680)).toBeNull();
    expect(upcomingBlocks(blocks, 605).map((x) => x.id)).toEqual(['b', 'c']);
  });

  it('snaps minutes and widens the timeline for out-of-range blocks', () => {
    expect(snapMinute(547)).toBe(540);
    expect(snapMinute(553)).toBe(555);
    expect(timelineRange([b('a', 330, 400)], 7, 22)).toEqual({ startMinute: 300, endMinute: 1320 });
    expect(timelineRange([b('a', 1380, 1440)], 7, 22)).toEqual({ startMinute: 420, endMinute: 1440 });
    // Viewing today at 3:33 AM or 11:30 PM keeps the current time on screen.
    expect(timelineRange([], 7, 22, 213)).toEqual({ startMinute: 180, endMinute: 1320 });
    expect(timelineRange([], 7, 22, 1410)).toEqual({ startMinute: 420, endMinute: 1440 });
  });
});

describe('suggestBlockStart', () => {
  const opts = { isToday: true, nowMinute: 610, dayStartHour: 8, dayEndHour: 18 };
  it('starts at the next free slot after now on today', () => {
    expect(suggestBlockStart([], 30, opts)).toBe(615);
    expect(suggestBlockStart([{ startMinute: 600, endMinute: 660 }], 30, opts)).toBe(660);
  });
  it('starts at the beginning of the day on other days', () => {
    expect(suggestBlockStart([], 30, { ...opts, isToday: false })).toBe(480);
  });
  it('spills past the end of the planned day, then clamps', () => {
    expect(suggestBlockStart([{ startMinute: 480, endMinute: 1080 }], 60, { ...opts, isToday: false })).toBe(1080);
    expect(suggestBlockStart([], 60, { ...opts, nowMinute: 1430 })).toBe(1380);
  });
});
