/**
 * Axis helpers for the small charts in Insights: round the top of the scale up to a "nice" number
 * (1, 2, 2.5, 5 × 10^n) so gridlines land on clean values.
 */
export interface NiceScale {
  max: number;
  ticks: number[];
}

const STEPS = [1, 2, 2.5, 5, 10];

export function niceScale(maxValue: number, tickCount = 3, minMax = 1): NiceScale {
  const target = Math.max(maxValue, minMax);
  const rough = target / tickCount;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = (STEPS.find((s) => s * magnitude >= rough) ?? 10) * magnitude;
  // Integer data (minutes, counts) should not get fractional ticks.
  const intStep = Math.max(1, Math.ceil(step));
  const max = intStep * Math.ceil(target / intStep);
  const ticks: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += intStep) ticks.push(v);
  return { max, ticks };
}

/** Compact tick label: 950, 1.2K, 12K. */
export function compactNumber(value: number): string {
  if (Math.abs(value) < 1000) return String(Math.round(value));
  const k = value / 1000;
  return `${k >= 10 ? Math.round(k) : Math.round(k * 10) / 10}K`;
}

/** Arithmetic mean (0 for an empty list), used for chart reference lines. */
export function average(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}
