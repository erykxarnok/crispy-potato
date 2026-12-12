import type { DoodleName } from '@/components/ui/Doodle';
import type { Quadrant } from '@/domain/quadrants';

/** Each quadrant's doodle: a flame for urgent work, a brain for planning, a paper plane to hand off, stones to let go. */
export const QUADRANT_DOODLE: Record<Quadrant, DoodleName> = {
  do: 'candle',
  schedule: 'brain',
  delegate: 'plane',
  eliminate: 'stones',
};
