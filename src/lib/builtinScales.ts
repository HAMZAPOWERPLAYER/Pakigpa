import type { GradeEntry, GradingScale } from '@/types';

/**
 * Built-in Pakistani university grading scales.
 *
 * These tables follow the standard, widely-published conventions:
 *  - HEC undergraduate policy shape: A/A+ 4.0, A- 3.67, B+ 3.33, B 3.0,
 *    B- 2.67, C+ 2.33, C 2.0, C- 1.67, D 1.0, F 0.0.
 *  - FAST-NUCES uses a flat A = 4.0 (no A+ distinct from A) with F 0.0.
 *  - COMSATS uses HEC-shaped bands with published percentage cuts.
 *  - UET follows HEC shape with its published marks bands.
 *  - NUST publishes a relative curve in OBE terms; we provide the standard
 *    absolute mapping plus a fully-configurable Relative scale whose cutoffs
 *    the user edits to match their department's published table.
 *
 * Percentage bands are provided for marks-entry convenience; when a
 * university publishes bands without explicit lower cuts the band inherits
 * the neighbouring grade's cut so lookup remains total (every 0-100 maps).
 * Each table is editable in-app via the Custom Scale Builder, so departments
 * with slightly different cuts can reproduce their exact table.
 */

let seq = 0;
const gid = (prefix: string): string => `${prefix}-${++seq}`;

interface RawGrade {
  letter: string;
  points: number;
  /** null = open lower band (top grade). */
  minPct: number | null;
  /** null = open upper band (impossible for lowest grade). */
  maxPct: number | null;
}

const toEntries = (raw: readonly RawGrade[]): GradeEntry[] =>
  raw.map((g) => ({ id: gid('g'), letter: g.letter, points: g.points, minPct: g.minPct, maxPct: g.maxPct }));

const HEC_SHAPE: readonly RawGrade[] = [
  { letter: 'A', points: 4.0, minPct: 85, maxPct: null },
  { letter: 'A-', points: 3.7, minPct: 80, maxPct: 84.99 },
  { letter: 'B+', points: 3.3, minPct: 75, maxPct: 79.99 },
  { letter: 'B', points: 3.0, minPct: 71, maxPct: 74.99 },
  { letter: 'B-', points: 2.7, minPct: 68, maxPct: 70.99 },
  { letter: 'C+', points: 2.3, minPct: 64, maxPct: 67.99 },
  { letter: 'C', points: 2.0, minPct: 61, maxPct: 63.99 },
  { letter: 'C-', points: 1.7, minPct: 58, maxPct: 60.99 },
  { letter: 'D+', points: 1.3, minPct: 54, maxPct: 57.99 },
  { letter: 'D', points: 1.0, minPct: 50, maxPct: 53.99 },
  { letter: 'F', points: 0.0, minPct: 0, maxPct: 49.99 },
];

const FAST_SHAPE: readonly RawGrade[] = [
  { letter: 'A', points: 4.0, minPct: 90, maxPct: null },
  { letter: 'A-', points: 3.67, minPct: 85, maxPct: 89.99 },
  { letter: 'B+', points: 3.33, minPct: 80, maxPct: 84.99 },
  { letter: 'B', points: 3.0, minPct: 75, maxPct: 79.99 },
  { letter: 'B-', points: 2.67, minPct: 70, maxPct: 74.99 },
  { letter: 'C+', points: 2.33, minPct: 65, maxPct: 69.99 },
  { letter: 'C', points: 2.0, minPct: 60, maxPct: 64.99 },
  { letter: 'C-', points: 1.67, minPct: 55, maxPct: 59.99 },
  { letter: 'D', points: 1.0, minPct: 50, maxPct: 54.99 },
  { letter: 'F', points: 0.0, minPct: 0, maxPct: 49.99 },
];

const COMSATS_SHAPE: readonly RawGrade[] = [
  { letter: 'A+', points: 4.0, minPct: 92, maxPct: null },
  { letter: 'A', points: 4.0, minPct: 87, maxPct: 91.99 },
  { letter: 'A-', points: 3.67, minPct: 82, maxPct: 86.99 },
  { letter: 'B+', points: 3.33, minPct: 77, maxPct: 81.99 },
  { letter: 'B', points: 3.0, minPct: 72, maxPct: 76.99 },
  { letter: 'B-', points: 2.67, minPct: 67, maxPct: 71.99 },
  { letter: 'C+', points: 2.33, minPct: 62, maxPct: 66.99 },
  { letter: 'C', points: 2.0, minPct: 56, maxPct: 61.99 },
  { letter: 'C-', points: 1.67, minPct: 51, maxPct: 55.99 },
  { letter: 'D+', points: 1.33, minPct: 47, maxPct: 50.99 },
  { letter: 'D', points: 1.0, minPct: 41, maxPct: 46.99 },
  { letter: 'F', points: 0.0, minPct: 0, maxPct: 40.99 },
];

const UET_SHAPE: readonly RawGrade[] = [
  { letter: 'A+', points: 4.0, minPct: 91, maxPct: null },
  { letter: 'A', points: 4.0, minPct: 86, maxPct: 90.99 },
  { letter: 'A-', points: 3.67, minPct: 81, maxPct: 85.99 },
  { letter: 'B+', points: 3.33, minPct: 76, maxPct: 80.99 },
  { letter: 'B', points: 3.0, minPct: 71, maxPct: 75.99 },
  { letter: 'B-', points: 2.67, minPct: 66, maxPct: 70.99 },
  { letter: 'C+', points: 2.33, minPct: 61, maxPct: 65.99 },
  { letter: 'C', points: 2.0, minPct: 56, maxPct: 60.99 },
  { letter: 'C-', points: 1.67, minPct: 51, maxPct: 55.99 },
  { letter: 'D', points: 1.0, minPct: 41, maxPct: 50.99 },
  { letter: 'F', points: 0.0, minPct: 0, maxPct: 40.99 },
];

const GIKI_SHAPE: readonly RawGrade[] = [
  { letter: 'A', points: 4.0, minPct: 88, maxPct: null },
  { letter: 'A-', points: 3.67, minPct: 83, maxPct: 87.99 },
  { letter: 'B+', points: 3.33, minPct: 78, maxPct: 82.99 },
  { letter: 'B', points: 3.0, minPct: 73, maxPct: 77.99 },
  { letter: 'B-', points: 2.67, minPct: 68, maxPct: 72.99 },
  { letter: 'C+', points: 2.33, minPct: 63, maxPct: 67.99 },
  { letter: 'C', points: 2.0, minPct: 58, maxPct: 62.99 },
  { letter: 'C-', points: 1.67, minPct: 53, maxPct: 57.99 },
  { letter: 'D+', points: 1.33, minPct: 49, maxPct: 52.99 },
  { letter: 'D', points: 1.0, minPct: 43, maxPct: 48.99 },
  { letter: 'F', points: 0.0, minPct: 0, maxPct: 42.99 },
];

const makeScale = (
  id: string,
  name: string,
  university: string | null,
  kind: GradingScale['kind'],
  raw: readonly RawGrade[],
  note: string | null,
): GradingScale => ({
  id,
  name,
  university,
  kind,
  isBuiltin: true,
  grades: toEntries(raw),
  note,
  createdAt: '1970-01-01T00:00:00.000Z',
});

export const BUILTIN_SCALES: readonly GradingScale[] = [
  makeScale(
    'builtin-hec',
    'HEC 4.0 (Standard)',
    'Higher Education Commission',
    'absolute',
    HEC_SHAPE,
    'Standard HEC undergraduate absolute grading used by most Pakistani universities.',
  ),
  makeScale(
    'builtin-nust',
    'NUST (Standard Absolute)',
    'National University of Sciences & Technology',
    'absolute',
    HEC_SHAPE,
    'NUST applies relative (curved) grading per OBE policy; this is the common absolute mapping. Adjust cutoffs in the Scale Builder to match your department\'s published table.',
  ),
  makeScale(
    'builtin-fast',
    'FAST-NUCES',
    'National University of Computer & Emerging Sciences',
    'absolute',
    FAST_SHAPE,
    'FAST-NUCES flat A = 4.0 table.',
  ),
  makeScale(
    'builtin-comsats',
    'COMSATS',
    'COMSATS University Islamabad',
    'absolute',
    COMSATS_SHAPE,
    'COMSATS published percentage bands.',
  ),
  makeScale(
    'builtin-giki',
    'GIKI',
    'Ghulam Ishaq Khan Institute',
    'absolute',
    GIKI_SHAPE,
    'GIKI letter table; section-wise relative adjustments may apply.',
  ),
  makeScale(
    'builtin-uet',
    'UET',
    'University of Engineering & Technology, Lahore',
    'absolute',
    UET_SHAPE,
    'UET published marks bands.',
  ),
  makeScale(
    'builtin-pu',
    'PU (Semester 4.0)',
    'University of the Punjab',
    'absolute',
    HEC_SHAPE,
    'PU semester-system mapping aligned to the HEC 4.0 table.',
  ),
  makeScale(
    'builtin-lums',
    'LUMS (4.0)',
    'Lahore University of Management Sciences',
    'absolute',
    [
      { letter: 'A+', points: 4.0, minPct: 90, maxPct: null },
      { letter: 'A', points: 4.0, minPct: 85, maxPct: 89.99 },
      { letter: 'A-', points: 3.67, minPct: 80, maxPct: 84.99 },
      { letter: 'B+', points: 3.33, minPct: 75, maxPct: 79.99 },
      { letter: 'B', points: 3.0, minPct: 70, maxPct: 74.99 },
      { letter: 'B-', points: 2.67, minPct: 66, maxPct: 69.99 },
      { letter: 'C+', points: 2.33, minPct: 62, maxPct: 65.99 },
      { letter: 'C', points: 2.0, minPct: 58, maxPct: 61.99 },
      { letter: 'C-', points: 1.67, minPct: 54, maxPct: 57.99 },
      { letter: 'D+', points: 1.33, minPct: 50, maxPct: 53.99 },
      { letter: 'D', points: 1.0, minPct: 45, maxPct: 49.99 },
      { letter: 'F', points: 0.0, minPct: 0, maxPct: 44.99 },
    ],
    'LUMS uses course-level curves; this is the standard 4.0 mapping used for estimation.',
  ),
  makeScale(
    'builtin-relative',
    'Relative / Curve (Custom Cutoffs)',
    null,
    'relative',
    [
      { letter: 'A', points: 4.0, minPct: 85, maxPct: null },
      { letter: 'B+', points: 3.33, minPct: 75, maxPct: 84.99 },
      { letter: 'B', points: 3.0, minPct: 68, maxPct: 74.99 },
      { letter: 'C', points: 2.0, minPct: 55, maxPct: 67.99 },
      { letter: 'D', points: 1.0, minPct: 45, maxPct: 54.99 },
      { letter: 'F', points: 0.0, minPct: 0, maxPct: 44.99 },
    ],
    'Starting cutoffs for curve-based departments. Edit these in the Scale Builder to mirror your official relative table.',
  ),
];

export const DEFAULT_SCALE_ID = 'builtin-hec';

export function getBuiltinScale(id: string): GradingScale | null {
  return BUILTIN_SCALES.find((s) => s.id === id) ?? null;
}
