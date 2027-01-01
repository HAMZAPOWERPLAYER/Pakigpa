/**
 * PakiGPA UI component barrel — Part 5 design system.
 *
 * Existing direct-path imports (`@/ui/components/Button`, etc.) keep working;
 * this barrel is the preferred import surface for new/parent-integrated code.
 */

// ---- Existing primitives (preserved exports) ----
export { Button } from './Button';
export type { ButtonProps } from './Button';
export { Card, SectionTitle, StatChip } from './Card';
export { EmptyState } from './EmptyState';
export { GpaRing } from './GpaRing';
export { GradePicker } from './GradePicker';
export { Header } from './Header';
export type { HeaderProps } from './Header';
export { LegalContent } from './LegalContent';
export { ModalSheet } from './ModalSheet';
export { Screen, screenStyles } from './Screen';
export { SettingsRow } from './SettingsRow';
export { Skeleton } from './Skeleton';
export { TermBadge } from './TermBadge';
export { TextField } from './TextField';
export { TrendChart } from './TrendChart';

// ---- Part 5 layout & actions ----
export { AppScreen } from './AppScreen';
export type { AppScreenProps } from './AppScreen';
export { AppHeader } from './AppHeader';
export type { AppHeaderProps } from './AppHeader';
export { SectionHeader } from './SectionHeader';
export type { SectionHeaderProps } from './SectionHeader';
export { PrimaryButton } from './PrimaryButton';
export type { PrimaryButtonProps } from './PrimaryButton';
export { SecondaryButton } from './SecondaryButton';
export type { SecondaryButtonProps } from './SecondaryButton';
export { IconButton } from './IconButton';
export type { IconButtonProps, IconButtonVariant } from './IconButton';

// ---- Part 5 surfaces & data cards ----
export { SurfaceCard } from './SurfaceCard';
export type { SurfaceCardProps, SurfaceCardTone } from './SurfaceCard';
export { StatCard } from './StatCard';
export type { StatCardProps, StatCardTone } from './StatCard';
export { GPASummaryCard } from './GPASummaryCard';
export type { GPASummaryCardProps } from './GPASummaryCard';
export { SemesterCard } from './SemesterCard';
export type { SemesterCardProps } from './SemesterCard';
export { CourseCard } from './CourseCard';
export type { CourseCardProps } from './CourseCard';

// ---- Part 5 indicators & badges ----
export { GradeBadge } from './GradeBadge';
export type { GradeBadgeProps, GradeBadgeTone } from './GradeBadge';
export { CreditBadge } from './CreditBadge';
export type { CreditBadgeProps } from './CreditBadge';
export { ProgressIndicator } from './ProgressIndicator';
export type { ProgressIndicatorProps, ProgressTone } from './ProgressIndicator';
export { LoadingState } from './LoadingState';
export type { LoadingStateProps } from './LoadingState';
export { ErrorState } from './ErrorState';
export type { ErrorStateProps } from './ErrorState';

// ---- Part 5 overlays & forms ----
export { ConfirmationDialog } from './ConfirmationDialog';
export type { ConfirmationDialogProps } from './ConfirmationDialog';
export { BottomSheet } from './BottomSheet';
export type { BottomSheetProps } from './BottomSheet';
export { FormField } from './FormField';
export type { FormFieldProps } from './FormField';
export { SelectField } from './SelectField';
export type { SelectFieldProps, SelectFieldOption } from './SelectField';

// ---- Pure helpers ----
export { formatCreditHours, formatCount, formatScaleMax } from './formatters';
