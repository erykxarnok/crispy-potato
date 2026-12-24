import type { Database } from './database.types';

type Enums = Database['public']['Enums'];
export type Difficulty = Enums['difficulty'];
export type Objective = Enums['training_objective'];
export type AccessTier = Enums['access_tier'];
export type ContentStatus = Enums['content_status'];
export type PracticeMode = Enums['practice_mode'];
export type AchievementMetric = Enums['achievement_metric'];

export const DIFFICULTIES: readonly Difficulty[] = ['beginner', 'intermediate', 'advanced'];
