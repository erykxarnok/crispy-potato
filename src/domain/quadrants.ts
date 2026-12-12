export type Quadrant = 'do' | 'schedule' | 'delegate' | 'eliminate';

export const QUADRANTS: readonly Quadrant[] = ['do', 'schedule', 'delegate', 'eliminate'];

export interface QuadrantInfo {
  id: Quadrant;
  code: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  label: string;
  /** Short verb used on buttons ("Move to Schedule"). */
  action: string;
  important: boolean;
  urgent: boolean;
  description: string;
  guidance: string;
}

export const QUADRANT_INFO: Record<Quadrant, QuadrantInfo> = {
  do: {
    id: 'do',
    code: 'Q1',
    label: 'Do First',
    action: 'Do first',
    important: true,
    urgent: true,
    description: 'Urgent and important',
    guidance: 'Deadlines and crises. Handle these today.',
  },
  schedule: {
    id: 'schedule',
    code: 'Q2',
    label: 'Schedule',
    action: 'Schedule',
    important: true,
    urgent: false,
    description: 'Important, not urgent',
    guidance: 'Goals and deep work. Block time for these.',
  },
  delegate: {
    id: 'delegate',
    code: 'Q3',
    label: 'Delegate',
    action: 'Delegate',
    important: false,
    urgent: true,
    description: 'Urgent, not important',
    guidance: 'Interruptions. Hand off, batch or keep brief.',
  },
  eliminate: {
    id: 'eliminate',
    code: 'Q4',
    label: 'Eliminate',
    action: 'Eliminate',
    important: false,
    urgent: false,
    description: 'Neither urgent nor important',
    guidance: 'Distractions. Drop them or do them last.',
  },
};

export function quadrantFromFlags(important: boolean, urgent: boolean): Quadrant {
  if (important) return urgent ? 'do' : 'schedule';
  return urgent ? 'delegate' : 'eliminate';
}

export function isQuadrant(value: unknown): value is Quadrant {
  return typeof value === 'string' && (QUADRANTS as readonly string[]).includes(value);
}
