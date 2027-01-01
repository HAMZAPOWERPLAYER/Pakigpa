---
name: Academic Clarity
colors:
  surface: '#fcf8ff'
  surface-dim: '#dcd8e5'
  surface-bright: '#fcf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f2ff'
  surface-container: '#f0ecf9'
  surface-container-high: '#eae6f4'
  surface-container-highest: '#e4e1ee'
  on-surface: '#1b1b24'
  on-surface-variant: '#464555'
  inverse-surface: '#302f39'
  inverse-on-surface: '#f3effc'
  outline: '#777587'
  outline-variant: '#c7c4d8'
  surface-tint: '#4d44e3'
  primary: '#3525cd'
  on-primary: '#ffffff'
  primary-container: '#4f46e5'
  on-primary-container: '#dad7ff'
  inverse-primary: '#c3c0ff'
  secondary: '#006b5f'
  on-secondary: '#ffffff'
  secondary-container: '#62fae3'
  on-secondary-container: '#007165'
  tertiary: '#7e3000'
  on-tertiary: '#ffffff'
  tertiary-container: '#a44100'
  on-tertiary-container: '#ffd2be'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e2dfff'
  primary-fixed-dim: '#c3c0ff'
  on-primary-fixed: '#0f0069'
  on-primary-fixed-variant: '#3323cc'
  secondary-fixed: '#62fae3'
  secondary-fixed-dim: '#3cddc7'
  on-secondary-fixed: '#00201c'
  on-secondary-fixed-variant: '#005047'
  tertiary-fixed: '#ffdbcc'
  tertiary-fixed-dim: '#ffb695'
  on-tertiary-fixed: '#351000'
  on-tertiary-fixed-variant: '#7b2f00'
  background: '#fcf8ff'
  on-background: '#1b1b24'
  surface-variant: '#e4e1ee'
typography:
  display:
    fontFamily: Inter
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  title-lg:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  numeric-stat:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1'
    letterSpacing: -0.03em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  container-margin: 20px
  gutter: 16px
---

## Brand & Style

This design system centers on a **Modern Academic** aesthetic, prioritizing clarity, calm, and institutional trust for Pakistani students managing their educational milestones. The style combines **Minimalism** with **Corporate Modern** elements—utilizing generous whitespace, precise typography, and subtle layering to reduce the cognitive load of complex grade calculations.

The emotional response is one of organized progress. By using a light cream base and deep charcoal-indigo for depth, the UI feels more like a high-end planner than a calculator. Visual interest is introduced through controlled gradients and "soft-touch" interface elements that provide a tactile, premium feel.

## Colors

The palette is anchored by **Indigo (#4F46E5)**, signifying authority and focus, paired with **Mint (#2DD4BF)** for a fresh, optimistic secondary accent used for success states and interactive highlights. 

- **Surface Tiers**: Use the Cream Light (#FAF9F6) for the main background to reduce eye strain. In dark mode, the Charcoal-Indigo (#1A1B2E) provides a deep, immersive environment that maintains high legibility.
- **Semantic Logic**: Status colors follow standard conventions but are adjusted for high saturation to remain visible against both light and dark backgrounds.
- **Hero Surfaces**: Apply the Indigo-to-Violet gradient exclusively for high-impact areas like GPA summaries or primary call-to-actions to establish a clear visual hierarchy.

## Typography

**Inter** is the sole typeface, utilized across four weights (400, 500, 600, 700) to create a systematic, utilitarian hierarchy. 

- **Numerical Focus**: Since the product revolves around GPA, use the `numeric-stat` style for the primary GPA output. 
- **Readability**: Body text should maintain a 150% line-height to ensure course lists and grade descriptions are easily scannable.
- **Letter Spacing**: Apply slight negative tracking on large headlines to keep the professional, "tight" editorial look, while using positive tracking on labels for better legibility at small sizes.

## Layout & Spacing

The system follows a **Fixed-Fluid Hybrid** model. On mobile, content is contained within 20px side margins. On tablet and desktop, content is centered in a max-width container (1200px) with a 12-column grid.

- **Rhythm**: All spacing must be a multiple of 4px. Use `md (16px)` for internal card padding and `lg (24px)` for vertical section spacing.
- **Course Entry**: Elements within a course entry (Credit Hours, Grade, Name) should use `sm (8px)` gutters to visually group related information.

## Elevation & Depth

Hierarchy is established through **Tonal Layering** and **Subtle Shadows** rather than heavy borders.

- **Surface Levels**: Level 0 is the background. Level 1 is the main card container, featuring a 1px border (#E5E7EB in light mode, #2D2E42 in dark mode) and a soft, diffused shadow (Y: 4, Blur: 12, Opacity: 0.05).
- **Interactions**: Elevated buttons or active cards should use a secondary shadow tier (Y: 8, Blur: 20, Opacity: 0.08) to simulate "lifting" off the surface.
- **Glassmorphism**: Use a background blur (12px) on the bottom tab bar and top navigation headers to maintain context while scrolling.

## Shapes

The shape language is characterized by "High-Radius Geometry." 

- **Cards**: Use 24px for large dashboard containers and 16px for secondary items.
- **Pills**: Chips, status indicators, and category tags must always be 999px (fully rounded) to contrast against the structural card shapes.
- **Inputs**: Text fields and dropdowns should mirror the `button_radius` (12px) to maintain a cohesive interactive language.

## Components

- **Hero Cards**: Large containers using the `accent_gradient`. Text inside must be White (#FFFFFF) regardless of the global color mode.
- **Buttons**:
    - *Primary*: Solid Indigo background, 12px radius, white text.
    - *Secondary*: Mint background with 10% opacity and Mint text (Soft Pill style).
- **Course List Item**: 1px border, 16px radius, with a trailing icon for "Edit" or "Delete". Background should be a slightly different tint than the main surface to distinguish items.
- **Soft Chips**: Use for semester labels (e.g., "Fall 2023"). Light background tint of the secondary color with high-contrast text.
- **Icons**: Use 20px Lucide-style outline icons with a 1.5px stroke width. Icons must always be centered within a 40px hit area for accessibility.
- **Bottom Navigation**: Floating or pinned bar with a blur effect. Active states use a solid Indigo icon; inactive states use a low-opacity Charcoal-Indigo.
- **Input Fields**: 1px solid border that transitions to 2px Indigo on focus. Background should be #FFFFFF (Light) or #24263D (Dark).