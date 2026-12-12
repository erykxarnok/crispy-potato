import { QUADRANT_INFO, QUADRANTS, isQuadrant, quadrantFromFlags } from '../quadrants';

describe('quadrants', () => {
  it('maps the two Eisenhower questions onto a quadrant', () => {
    expect(quadrantFromFlags(true, true)).toBe('do');
    expect(quadrantFromFlags(true, false)).toBe('schedule');
    expect(quadrantFromFlags(false, true)).toBe('delegate');
    expect(quadrantFromFlags(false, false)).toBe('eliminate');
  });

  it('agrees with the flags in QUADRANT_INFO', () => {
    for (const q of QUADRANTS) {
      expect(quadrantFromFlags(QUADRANT_INFO[q].important, QUADRANT_INFO[q].urgent)).toBe(q);
    }
  });

  it('recognises valid quadrant ids only', () => {
    expect(isQuadrant('do')).toBe(true);
    expect(isQuadrant('later')).toBe(false);
    expect(isQuadrant(null)).toBe(false);
  });
});
