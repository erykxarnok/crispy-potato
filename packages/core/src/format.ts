import type { AccessTier, ContentStatus, Difficulty, Objective, PracticeMode } from './types';

export const difficultyLabel: Record<Difficulty, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
export const objectiveLabel: Record<Objective, string> = { self_defence: 'Self-defence', martial_arts: 'Martial arts', both: 'Both' };
export const accessLabel: Record<AccessTier, string> = { free: 'Free', premium: 'Premium' };
export const practiceModeLabel: Record<PracticeMode, string> = {
  solo: 'Solo practice',
  supervised_partner: 'Supervised partner practice',
  instructor_led: 'Instructor-led training',
};

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}

/** 95 → "1:35" */
export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** What to tell people about content that isn't published, or null when it is. */
export function contentNotice(item: { is_sample: boolean | null; status: ContentStatus | null }): 'Sample' | 'Draft' | null {
  if (item.is_sample) return 'Sample';
  return item.status === 'published' ? null : 'Draft';
}
