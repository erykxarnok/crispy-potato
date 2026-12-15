/**
 * Reading a doFirst backup file. Everything in it is untrusted: this checks its shape, fills in
 * fields that older versions did not export, and repairs links to records that are not in the file,
 * so a restore either succeeds completely or changes nothing.
 */
import type {
  CategoryRow,
  DailyCheckinRow,
  DailyFocusTaskRow,
  DailyReflectionRow,
  FocusSessionRow,
  TaskRow,
  TimeBlockRow,
} from './rows';

/** A backup this large is not one doFirst wrote; refuse it before parsing. */
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

/** Thrown with a message that can be shown to the user as is. */
export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

export const NOT_A_BACKUP = 'This file is not a doFirst backup.';
export const NEWER_BACKUP = 'This backup was made by a newer version of doFirst. Update the app, then try again.';

export interface BackupContents {
  schemaVersion: number;
  exportedAt: string | null;
  tasks: TaskRow[];
  categories: CategoryRow[];
  timeBlocks: TimeBlockRow[];
  focusSessions: FocusSessionRow[];
  dailyCheckins: DailyCheckinRow[];
  dailyFocusTasks: DailyFocusTaskRow[];
  dailyReflections: DailyReflectionRow[];
  settings: Record<string, unknown>;
}

type Kind = 'text' | 'int';
/** [column, kind, default when missing (undefined = required)]. A null default makes it nullable. */
type Column = readonly [string, Kind, (string | number | null)?];

const TASK: readonly Column[] = [
  ['id', 'text'],
  ['title', 'text'],
  ['description', 'text', ''],
  ['due_date', 'text', null],
  ['due_time', 'text', null],
  ['priority', 'int', 0],
  ['estimated_minutes', 'int', null],
  ['category_id', 'text', null],
  ['quadrant', 'text', null],
  ['completed_at', 'int', null],
  ['created_at', 'int'],
  ['updated_at', 'int'],
  ['delegated_to', 'text', null],
  ['delegated_at', 'int', null],
  ['follow_up_date', 'text', null],
  ['archived_at', 'int', null],
];
const CATEGORY: readonly Column[] = [
  ['id', 'text'],
  ['name', 'text'],
  ['color', 'text'],
  ['position', 'int', 0],
  ['created_at', 'int', 0],
];
const BLOCK: readonly Column[] = [
  ['id', 'text'],
  ['date', 'text'],
  ['start_minute', 'int'],
  ['end_minute', 'int'],
  ['title', 'text', ''],
  ['task_id', 'text', null],
  ['notes', 'text', ''],
  ['created_at', 'int'],
  ['updated_at', 'int'],
];
const SESSION: readonly Column[] = [
  ['id', 'text'],
  ['task_id', 'text', null],
  ['phase', 'text'],
  ['outcome', 'text'],
  ['planned_seconds', 'int'],
  ['actual_seconds', 'int'],
  ['started_at', 'int'],
  ['ended_at', 'int'],
];
const CHECKIN: readonly Column[] = [
  ['date', 'text'],
  ['energy', 'int'],
  ['intention', 'text', ''],
  ['created_at', 'int'],
  ['updated_at', 'int'],
];
const FOCUS_TASK: readonly Column[] = [
  ['date', 'text'],
  ['task_id', 'text'],
  ['position', 'int'],
];
const REFLECTION: readonly Column[] = [
  ['date', 'text'],
  ['rating', 'int'],
  ['went_well', 'text', ''],
  ['to_improve', 'text', ''],
  ['created_at', 'int'],
  ['updated_at', 'int'],
];

/** The columns written for each table on restore, in insert order. */
export const BACKUP_TABLES = [
  { key: 'categories', table: 'categories', columns: CATEGORY },
  { key: 'tasks', table: 'tasks', columns: TASK },
  { key: 'timeBlocks', table: 'time_blocks', columns: BLOCK },
  { key: 'focusSessions', table: 'focus_sessions', columns: SESSION },
  { key: 'dailyCheckins', table: 'daily_checkins', columns: CHECKIN },
  { key: 'dailyFocusTasks', table: 'daily_focus_tasks', columns: FOCUS_TASK },
  { key: 'dailyReflections', table: 'daily_reflections', columns: REFLECTION },
] as const;

const LABELS: Record<(typeof BACKUP_TABLES)[number]['key'], string> = {
  categories: 'categories',
  tasks: 'tasks',
  timeBlocks: 'time blocks',
  focusSessions: 'focus sessions',
  dailyCheckins: 'check-ins',
  dailyFocusTasks: 'check-in picks',
  dailyReflections: 'reflections',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readRows<T>(payload: Record<string, unknown>, key: keyof typeof LABELS, columns: readonly Column[], optional: boolean): T[] {
  const raw = payload[key];
  if (raw === undefined && optional) return [];
  if (!Array.isArray(raw)) throw new BackupError(NOT_A_BACKUP);
  return raw.map((item, index) => {
    const damaged = () => new BackupError(`This backup is damaged (${LABELS[key]}, item ${index + 1}). Nothing was changed.`);
    if (!isRecord(item)) throw damaged();
    const row: Record<string, string | number | null> = {};
    for (const [column, kind, fallback] of columns) {
      const value = item[column];
      if (value === undefined || value === null) {
        if (fallback === undefined) throw damaged();
        row[column] = fallback;
      } else if (kind === 'text' ? typeof value === 'string' : Number.isSafeInteger(value)) {
        row[column] = value as string | number;
      } else {
        throw damaged();
      }
    }
    return row as T;
  });
}

/**
 * Parses and checks a backup file's text. Accepts any schema version up to `latestVersion`;
 * fields an older version did not have get their defaults.
 */
export function parseBackup(text: string, latestVersion: number): BackupContents {
  if (text.length > MAX_BACKUP_BYTES) throw new BackupError(NOT_A_BACKUP);
  let payload: unknown;
  try {
    payload = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    throw new BackupError(NOT_A_BACKUP);
  }
  if (!isRecord(payload) || payload.app !== 'doFirst') throw new BackupError(NOT_A_BACKUP);
  const version = payload.schemaVersion;
  if (!Number.isSafeInteger(version) || (version as number) < 1) throw new BackupError(NOT_A_BACKUP);
  if ((version as number) > latestVersion) throw new BackupError(NEWER_BACKUP);
  const settings = payload.settings === undefined ? {} : payload.settings;
  if (!isRecord(settings)) throw new BackupError(NOT_A_BACKUP);

  const contents: BackupContents = {
    schemaVersion: version as number,
    exportedAt: typeof payload.exportedAt === 'string' ? payload.exportedAt : null,
    categories: readRows(payload, 'categories', CATEGORY, false),
    tasks: readRows(payload, 'tasks', TASK, false),
    timeBlocks: readRows(payload, 'timeBlocks', BLOCK, false),
    focusSessions: readRows(payload, 'focusSessions', SESSION, false),
    // Added in schema 3; older backups have none.
    dailyCheckins: readRows(payload, 'dailyCheckins', CHECKIN, true),
    dailyFocusTasks: readRows(payload, 'dailyFocusTasks', FOCUS_TASK, true),
    dailyReflections: readRows(payload, 'dailyReflections', REFLECTION, true),
    settings,
  };
  return repairLinks(contents);
}

/** Drops links to records that are not in the backup, the way deleting them would. */
function repairLinks(b: BackupContents): BackupContents {
  const categoryIds = new Set(b.categories.map((c) => c.id));
  const taskIds = new Set(b.tasks.map((t) => t.id));
  const checkinDates = new Set(b.dailyCheckins.map((c) => c.date));
  return {
    ...b,
    tasks: b.tasks.map((t) => (t.category_id !== null && !categoryIds.has(t.category_id) ? { ...t, category_id: null } : t)),
    timeBlocks: b.timeBlocks.map((block) => {
      if (block.task_id === null || taskIds.has(block.task_id)) return block;
      return { ...block, task_id: null, title: block.title.trim() ? block.title : 'Time block' };
    }),
    focusSessions: b.focusSessions.map((s) => (s.task_id !== null && !taskIds.has(s.task_id) ? { ...s, task_id: null } : s)),
    dailyFocusTasks: b.dailyFocusTasks.filter((p) => taskIds.has(p.task_id) && checkinDates.has(p.date)),
  };
}

/** What the confirmation shows before a restore: "12 tasks, 3 time blocks and 40 focus sessions". */
export function describeBackup(b: BackupContents): string {
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const parts = [
    count(b.tasks.length, 'task', 'tasks'),
    count(b.timeBlocks.length, 'time block', 'time blocks'),
    count(b.focusSessions.length, 'focus session', 'focus sessions'),
  ];
  const days = new Set([...b.dailyCheckins.map((c) => c.date), ...b.dailyReflections.map((r) => r.date)]).size;
  if (days > 0) parts.push(count(days, 'day of check-ins and reflections', 'days of check-ins and reflections'));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
}
