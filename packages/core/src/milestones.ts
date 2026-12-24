import type { AchievementMetric } from './types';

export interface Milestone {
  id: string;
  title: string;
  description: string;
  metric: AchievementMetric;
  threshold: number;
}

export type MilestoneTotals = Record<AchievementMetric, number>;

/** The next unearned milestone for each kind, closest to completion first. */
export function upcomingMilestones<M extends Milestone>(milestones: readonly M[], earnedIds: ReadonlySet<string>, totals: MilestoneTotals) {
  const next = new Map<AchievementMetric, M>();
  for (const milestone of [...milestones].sort((a, b) => a.threshold - b.threshold)) {
    if (!earnedIds.has(milestone.id) && !next.has(milestone.metric)) next.set(milestone.metric, milestone);
  }
  return [...next.values()]
    .map((milestone) => ({ milestone, current: Math.min(totals[milestone.metric], milestone.threshold) }))
    .sort((a, b) => b.current / b.milestone.threshold - a.current / a.milestone.threshold);
}
