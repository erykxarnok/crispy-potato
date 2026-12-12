import type { TimeBlock } from '@/domain/planner';
import type { Category } from '@/domain/categories';
import { isQuadrant } from '@/domain/quadrants';
import { isPriority, type Task } from '@/domain/tasks';
import type { Phase, SessionOutcome } from '@/domain/timer';

/** Raw row shapes as stored in SQLite (snake_case, nullable columns). */
export interface TaskRow {
  id: string;
  title: string;
  description: string;
  due_date: string | null;
  due_time: string | null;
  priority: number;
  estimated_minutes: number | null;
  category_id: string | null;
  quadrant: string | null;
  completed_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface CategoryRow {
  id: string;
  name: string;
  color: string;
  position: number;
  created_at: number;
}

export interface TimeBlockRow {
  id: string;
  date: string;
  start_minute: number;
  end_minute: number;
  title: string;
  task_id: string | null;
  notes: string;
  created_at: number;
  updated_at: number;
}

export interface FocusSessionRow {
  id: string;
  task_id: string | null;
  phase: Phase;
  outcome: SessionOutcome;
  planned_seconds: number;
  actual_seconds: number;
  started_at: number;
  ended_at: number;
}

export function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    dueDate: row.due_date,
    dueTime: row.due_time,
    priority: isPriority(row.priority) ? row.priority : 0,
    estimatedMinutes: row.estimated_minutes,
    categoryId: row.category_id,
    quadrant: isQuadrant(row.quadrant) ? row.quadrant : null,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapCategory(row: CategoryRow): Category {
  return { id: row.id, name: row.name, color: row.color, position: row.position, createdAt: row.created_at };
}

export function mapBlock(row: TimeBlockRow): TimeBlock {
  return {
    id: row.id,
    date: row.date,
    startMinute: row.start_minute,
    endMinute: row.end_minute,
    title: row.title ?? '',
    taskId: row.task_id,
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
