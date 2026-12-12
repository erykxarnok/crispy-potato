import { average, compactNumber, niceScale } from '../chart';

describe('niceScale', () => {
  it('rounds the top up to a clean step', () => {
    expect(niceScale(47)).toEqual({ max: 60, ticks: [0, 20, 40, 60] });
    expect(niceScale(100)).toEqual({ max: 100, ticks: [0, 50, 100] });
    expect(niceScale(130)).toEqual({ max: 150, ticks: [0, 50, 100, 150] });
  });
  it('never produces fractional ticks for small counts', () => {
    expect(niceScale(2)).toEqual({ max: 2, ticks: [0, 1, 2] });
    expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] });
  });
});

describe('compactNumber', () => {
  it('compacts thousands', () => {
    expect(compactNumber(950)).toBe('950');
    expect(compactNumber(1240)).toBe('1.2K');
    expect(compactNumber(12_400)).toBe('12K');
  });
});

describe('average', () => {
  it('averages values and treats an empty list as zero', () => {
    expect(average([10, 20, 0, 30])).toBe(15);
    expect(average([])).toBe(0);
  });
});
