import {
  bandSegment,
  formatBandRange,
  formatSignedDelta,
  pluralize,
  scaleRangeLabel,
  toneStatus,
} from '../../src/lib/part5Ui';
import {
  builderKindDescription,
  builderKindLabel,
  builderRowErrors,
} from '../../src/lib/part5ScaleBuilder';

describe('part5 scale presentation helpers', () => {
  it('formats band ranges with open ends and decimal trimming', () => {
    expect(formatBandRange(null, null)).toBe('No band');
    expect(formatBandRange(null, 49.99)).toBe('≤ 49.99%');
    expect(formatBandRange(85, null)).toBe('≥ 85%');
    expect(formatBandRange(70, 74.99)).toBe('70–74.99%');
  });

  it('builds clamped band track segments', () => {
    expect(bandSegment(0, 49.99).leftPct).toBe(0);
    expect(bandSegment(0, 49.99).widthPct).toBeCloseTo(49.99, 5);
    const top = bandSegment(85, null);
    expect(top.leftPct).toBe(85);
    expect(top.widthPct).toBe(15);
    // Out-of-range values are clamped into the 0–100 track.
    const clamped = bandSegment(-20, 140);
    expect(clamped.leftPct).toBe(0);
    expect(clamped.widthPct).toBe(100);
  });

  it('formats signed deltas and scale ranges without hardcoded 4.0', () => {
    expect(formatSignedDelta(0.14)).toBe('+0.14');
    expect(formatSignedDelta(-0.3)).toBe('-0.30');
    expect(formatSignedDelta(0)).toBe('0.00');
    expect(scaleRangeLabel(4)).toBe('0–4.0');
    expect(scaleRangeLabel(5)).toBe('0–5.0');
    expect(scaleRangeLabel(4.25)).toBe('0–4.25');
  });

  it('pluralizes and maps tones to visible status words', () => {
    expect(pluralize(1, 'course')).toBe('1 course');
    expect(pluralize(3, 'course')).toBe('3 courses');
    expect(toneStatus('success').label).toBe('Strong');
    expect(toneStatus('accent').label).toBe('Steady');
    expect(toneStatus('warning').label).toBe('Needs focus');
  });
});

describe('builderRowErrors', () => {
  const empty = { letterText: '', pointsText: '', minText: '', maxText: '' };

  it('stays silent for untouched empty rows before a save attempt', () => {
    const errors = builderRowErrors(empty, false);
    expect(errors).toEqual({ letter: null, points: null, min: null, max: null });
  });

  it('requires letter and points after an attempted save', () => {
    const errors = builderRowErrors(empty, true);
    expect(errors.letter).toMatch(/required/);
    expect(errors.points).toMatch(/required/);
    expect(errors.min).toBeNull();
    expect(errors.max).toBeNull();
  });

  it('reports malformed numbers immediately but accepts blanks', () => {
    const errors = builderRowErrors(
      { letterText: 'A', pointsText: 'abc', minText: '90x', maxText: '' },
      false,
    );
    expect(errors.letter).toBeNull();
    expect(errors.points).toMatch(/numeric/);
    expect(errors.min).toMatch(/number/);
    expect(errors.max).toBeNull();
  });

  it('accepts well-formed rows', () => {
    const errors = builderRowErrors(
      { letterText: 'A-', pointsText: '3.67', minText: '80', maxText: '84.99' },
      true,
    );
    expect(errors).toEqual({ letter: null, points: null, min: null, max: null });
  });
});

describe('builder kind copy', () => {
  it('has a label and description for every kind', () => {
    for (const kind of ['absolute', 'relative', 'percentage'] as const) {
      expect(builderKindLabel(kind).length).toBeGreaterThan(0);
      expect(builderKindDescription(kind).length).toBeGreaterThan(0);
    }
  });
});
