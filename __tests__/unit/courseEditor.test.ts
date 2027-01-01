import { initialCourseEntry, resolveCourseFields } from '../../src/lib/courseEditor';
import type { CourseDraftInput } from '../../src/lib/courseEditor';

const draft = (gradeLetter: string | null, marksPct: number | null): CourseDraftInput => ({
  gradeLetter,
  marksPct,
});

describe('initialCourseEntry', () => {
  it('defaults a new course to grade mode with empty fields', () => {
    expect(initialCourseEntry(null)).toEqual({ mode: 'grade', letter: null, marksText: '' });
  });

  it('opens a marks-only course in marks mode', () => {
    expect(initialCourseEntry(draft(null, 87.5))).toEqual({
      mode: 'marks',
      letter: null,
      marksText: '87.5',
    });
  });

  it('opens a letter-only course in grade mode preserving the letter', () => {
    expect(initialCourseEntry(draft('A', null))).toEqual({
      mode: 'grade',
      letter: 'A',
      marksText: '',
    });
  });

  it('prefers marks when both marks and a letter are stored, keeping both in state', () => {
    expect(initialCourseEntry(draft('B', 91.25))).toEqual({
      mode: 'marks',
      letter: 'B',
      marksText: '91.25',
    });
  });

  it('treats a course with neither grade nor marks as in-progress in grade mode', () => {
    expect(initialCourseEntry(draft(null, null))).toEqual({
      mode: 'grade',
      letter: null,
      marksText: '',
    });
    expect(initialCourseEntry(draft('   ', null))).toEqual({
      mode: 'grade',
      letter: null,
      marksText: '',
    });
  });

  it('treats non-finite marks as absent', () => {
    for (const badMarks of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(initialCourseEntry(draft('A-', badMarks))).toEqual({
        mode: 'grade',
        letter: 'A-',
        marksText: '',
      });
      expect(initialCourseEntry(draft(null, badMarks))).toEqual({
        mode: 'grade',
        letter: null,
        marksText: '',
      });
    }
  });
});

describe('resolveCourseFields', () => {
  it('marks mode without a mode switch preserves the existing letter', () => {
    expect(
      resolveCourseFields({
        mode: 'marks',
        letter: null,
        marksValue: 91,
        existing: draft('B', null),
        switchedMode: false,
      }),
    ).toEqual({ gradeLetter: 'B', marksPct: 91 });
  });

  it('grade mode without a mode switch preserves stored marks (P0 regression)', () => {
    expect(
      resolveCourseFields({
        mode: 'grade',
        letter: 'A',
        marksValue: null,
        existing: draft(null, 87.5),
        switchedMode: false,
      }),
    ).toEqual({ gradeLetter: 'A', marksPct: 87.5 });

    // Even when the existing course also has a letter, stored marks survive an untouched save.
    expect(
      resolveCourseFields({
        mode: 'grade',
        letter: 'A',
        marksValue: null,
        existing: draft('B', 87.5),
        switchedMode: false,
      }),
    ).toEqual({ gradeLetter: 'A', marksPct: 87.5 });
  });

  it('switching from grade to marks explicitly clears the opposing letter', () => {
    expect(
      resolveCourseFields({
        mode: 'marks',
        letter: 'B',
        marksValue: 91,
        existing: draft('B', 85),
        switchedMode: true,
      }),
    ).toEqual({ gradeLetter: null, marksPct: 91 });
  });

  it('switching from marks to grade explicitly clears the opposing marks', () => {
    expect(
      resolveCourseFields({
        mode: 'grade',
        letter: 'A',
        marksValue: 91,
        existing: draft('B', 87.5),
        switchedMode: true,
      }),
    ).toEqual({ gradeLetter: 'A', marksPct: null });
  });

  it('handles a new course with no existing values', () => {
    expect(
      resolveCourseFields({
        mode: 'grade',
        letter: 'A',
        marksValue: null,
        existing: null,
        switchedMode: false,
      }),
    ).toEqual({ gradeLetter: 'A', marksPct: null });

    expect(
      resolveCourseFields({
        mode: 'marks',
        letter: null,
        marksValue: 78.5,
        existing: null,
        switchedMode: false,
      }),
    ).toEqual({ gradeLetter: null, marksPct: 78.5 });
  });

  it('saves an empty in-progress course as both null', () => {
    expect(
      resolveCourseFields({
        mode: 'grade',
        letter: null,
        marksValue: null,
        existing: null,
        switchedMode: false,
      }),
    ).toEqual({ gradeLetter: null, marksPct: null });
  });
});
