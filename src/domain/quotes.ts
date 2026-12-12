import { diffDays, type DayKey } from '@/lib/dates';

export interface Quote {
  text: string;
  author: string;
}

/** A small, hand-checked set of quotes on time, priorities and focus (shown one per day). */
export const QUOTES: readonly Quote[] = [
  { text: 'Until we can manage time, we can manage nothing else.', author: 'Peter Drucker' },
  { text: 'Lost time is never found again.', author: 'Benjamin Franklin' },
  { text: 'The key is not to prioritize what’s on your schedule, but to schedule your priorities.', author: 'Stephen Covey' },
  { text: 'Patience is the companion of wisdom.', author: 'Saint Augustine' },
  { text: 'It is not enough to be industrious; so are the ants. What are you industrious about?', author: 'Henry David Thoreau' },
  { text: 'Efficiency is doing things right; effectiveness is doing the right things.', author: 'Peter Drucker' },
  { text: 'He who has begun has half done. Dare to be wise; begin!', author: 'Horace' },
  { text: 'Time is what we want most, but what we use worst.', author: 'William Penn' },
  { text: 'Rest is not idleness.', author: 'John Lubbock' },
  { text: 'It is not that we have a short time to live, but that we waste a lot of it.', author: 'Seneca' },
  { text: 'You may delay, but time will not.', author: 'Benjamin Franklin' },
  {
    text: 'I have two kinds of problems, the urgent and the important. The urgent are not important, and the important are never urgent.',
    author: 'Dwight D. Eisenhower',
  },
];

const EPOCH: DayKey = '2024-01-01';

/** Wraps any integer onto a valid quote index. */
export function wrapQuoteIndex(index: number): number {
  const n = QUOTES.length;
  return ((Math.trunc(index) % n) + n) % n;
}

/** The quote of the day: a stable rotation, so everyone sees the same quote on the same date. */
export function dailyQuoteIndex(day: DayKey): number {
  return wrapQuoteIndex(diffDays(EPOCH, day));
}
