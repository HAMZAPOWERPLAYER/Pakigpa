# Part 5 — UI/UX redesign

## Direction

The interface uses an academic indigo and violet identity, restrained cyan accents, readable Inter typography, and neutral surfaces. The dashboard emphasizes the active programme and scale, cumulative GPA and credits. The previous interface used a flatter collection of cards and headers. The new hierarchy separates summary information, actions and supporting details.

## Screen inventory

| Route | Presentation |
| --- | --- |
| Home | Scale-aware GPA summary, programme and scale selectors, semester overview and actions |
| Planner | Projected results, planned courses and target finder |
| Trends | Chart and semester breakdown with empty-data handling |
| Settings | Grouped settings, backup and restore, support and confirmation for destructive actions |
| Semester new and detail | Entry form, course cards, semester actions and confirmations |
| Course edit | Distinct marks and grade entry with inline feedback |
| Degrees | Programme list and management |
| Scales and scale builder | Built-in and custom scales, grade bands and ranges |
| Onboarding | Short first-launch explanation and legal acknowledgement |
| Privacy and terms | Shared themed header and legal content |
| Support | Themed support information |
| Root and tab layouts | Shared navigation and theme presentation |

## Tokens and components

The theme defines light and dark backgrounds, surfaces, text, borders, accents, chart colors and a limited gradient for the GPA summary. Spacing and radius scales provide consistent rhythm. Shared components include AppScreen, AppHeader, SectionHeader, buttons, SurfaceCard, StatCard, GPASummaryCard, CourseCard, SemesterCard, badges, progress indicators, form fields, sheets, confirmation dialogs and loading and error states.

## Navigation, accessibility and layout

Existing Expo Router paths remain in place. Tab styling, headers and action presentation share the same theme. Controls include accessibility labels and roles, visible text for status, and press feedback. Screen and sheet transitions respect the system reduced-motion setting. Scrollable forms, safe-area padding and flexible layouts support smaller windows. Device-level font scaling, keyboard behavior, tablet and landscape layouts still require rendered verification.

## Preservation and performance

The redesign retains the existing calculation, grading, persistence and backup paths. No schema, app identifier, dependency or advertising SDK change is intended. Gradients are limited to prominent summaries, and motion is restrained. Transcript styling follows the same palette while retaining its data and export flow.

## Validation

- TypeScript: passed after correcting initial type errors.
- Project release checks: passed.
- Expo Doctor: 20 of 20 checks passed.
- Expo install check: dependencies up to date.
- Jest: 14 suites and 250 tests passed.
- Android export: see verification status below.
- Part 4 cloud build validation: no evidence of a completed cloud build was found in the available upgrade reports.

## Visual review and limitations

The route and shared-component source was reviewed. No complete rendered device review or screenshots were obtained. Light and dark appearance, small phones, tablets, landscape, TalkBack, and actual PDF output need on-device review. No production release or advertising integration was performed.

## Changed files

- `app/(tabs)/_layout.tsx`
- `app/(tabs)/index.tsx`
- `app/(tabs)/planner.tsx`
- `app/(tabs)/settings.tsx`
- `app/(tabs)/trends.tsx`
- `app/_layout.tsx`
- `app/course/edit.tsx`
- `app/degrees.tsx`
- `app/onboarding.tsx`
- `app/scale-builder.tsx`
- `app/scales.tsx`
- `app/semester/[id].tsx`
- `app/semester/new.tsx`
- `app/support.tsx`
- `src/legal/documents.ts`
- `src/lib/export.ts`
- `src/lib/theme.ts`
- `src/ui/components/Button.tsx`
- `src/ui/components/Card.tsx`
- `src/ui/components/EmptyState.tsx`
- `src/ui/components/GpaRing.tsx`
- `src/ui/components/GradePicker.tsx`
- `src/ui/components/Header.tsx`
- `src/ui/components/LegalContent.tsx`
- `src/ui/components/ModalSheet.tsx`
- `src/ui/components/Screen.tsx`
- `src/ui/components/SettingsRow.tsx`
- `src/ui/components/Skeleton.tsx`
- `src/ui/components/TermBadge.tsx`
- `src/ui/components/TextField.tsx`
- `src/ui/components/TrendChart.tsx`
- `__tests__/unit/part5HomeSemesters.test.ts`
- `__tests__/unit/part5PlannerTrends.test.ts`
- `__tests__/unit/part5ScalesDegrees.test.ts`
- `__tests__/unit/part5SettingsOnboardingCopy.test.ts`
- `docs/upgrade/PART_5_UI_UX_REDESIGN.md`
- `src/hooks/useReducedMotion.ts`
- `src/lib/part5HomeSemesters.ts`
- `src/lib/part5PlannerTrends.ts`
- `src/lib/part5ScaleBuilder.ts`
- `src/lib/part5Ui.ts`
- `src/ui/components/AppHeader.tsx`
- `src/ui/components/AppScreen.tsx`
- `src/ui/components/BottomSheet.tsx`
- `src/ui/components/ConfirmationDialog.tsx`
- `src/ui/components/CourseCard.tsx`
- `src/ui/components/CreditBadge.tsx`
- `src/ui/components/ErrorState.tsx`
- `src/ui/components/FormField.tsx`
- `src/ui/components/GPASummaryCard.tsx`
- `src/ui/components/GradeBadge.tsx`
- `src/ui/components/IconButton.tsx`
- `src/ui/components/LoadingState.tsx`
- `src/ui/components/PrimaryButton.tsx`
- `src/ui/components/ProgressIndicator.tsx`
- `src/ui/components/SecondaryButton.tsx`
- `src/ui/components/SectionHeader.tsx`
- `src/ui/components/SelectField.tsx`
- `src/ui/components/SemesterCard.tsx`
- `src/ui/components/StatCard.tsx`
- `src/ui/components/SurfaceCard.tsx`
- `src/ui/components/formatters.ts`
- `src/ui/components/index.ts`

## Verification status

Android export was started with two workers and had not completed at the time of this report. The combined verification command was also started with a 25-second timeout.
