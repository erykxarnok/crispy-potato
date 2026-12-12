import { withAlpha } from '../color';

describe('withAlpha', () => {
  it('converts hex to rgba and clamps alpha', () => {
    expect(withAlpha('#CF4A22', 0.1)).toBe('rgba(207, 74, 34, 0.1)');
    expect(withAlpha('#ffffff', 2)).toBe('rgba(255, 255, 255, 1)');
  });
  it('passes through non-hex colours', () => {
    expect(withAlpha('rgba(0, 0, 0, 0.5)', 0.2)).toBe('rgba(0, 0, 0, 0.5)');
  });
});
