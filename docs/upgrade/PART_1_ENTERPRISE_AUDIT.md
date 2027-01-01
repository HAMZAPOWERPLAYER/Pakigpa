# PakiGPA — Part 1: Enterprise-Grade Engineering Audit & Upgrade Blueprint

| Field | Value |
|---|---|
| Document | `docs/upgrade/PART_1_ENTERPRISE_AUDIT.md` |
| Application | PakiGPA (`com.hamzapowerplayer.pakigpa`) |
| Audited code | `PakiGPA-main` working copy, application version `1.1.1`, Android `versionCode` 3 |
| Audit date | 31 December 2026 |
| Audit mode | Read-only inspection + non-destructive verification commands. No source, schema, package, config, native, or store changes were made. |
| Phase status | **Part 1 complete. Part 2 not started and not authorized.** |
| Target stack | Expo SDK 58 stable (`expo@58.1.5`), React Native `0.88.2`, React `19.3.0` |
| Target monetization | Unity Ads **Android-only** — banner + interstitial; Game ID `800572484`; placements `BP_Banner_Android`, `BP_Interstitial_Android` |

**Evidence legend used throughout this report**

- **[C] Confirmed** — observed directly in repository files (with `path:line` references) or in command output reproduced in this report.
- **[A] Assumption / unverified** — not proven by repository evidence or by a runnable check in this phase; must be validated in Part 2 (often by a build/device spike).
- **[R] Recommendation** — proposed action for Part 2 or for owner decision; not implemented in Part 1.
- Severities: **P0 Critical**, **P1 High**, **P2 Medium**, **P3 Low**.

**Authoritative external references consulted during this audit**

- Expo changelogs for SDK 55, 56, 57 and 58 (https://expo.dev/changelog/sdk-58, plus the SDK 55–57 release notes), Expo SDK 58 docs (https://docs.expo.dev/versions/v58.0.0/), Expo upgrade guide (https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/), Expo Router SDK 57→58 migration guide, `expo-file-system` and `expo-sqlite` SDK 58 docs, and the Expo SDK 58 bare template (`expo@~58.1.5`, `react@19.3.0`, `react-native@0.88.2`).
- Unity Ads Android 4.22.0 docs: integration requirements, install/initialize, banner, interstitial, test integration, Privacy API/custom consent, child data laws, and the Unity "Google Play data safety section for Unity Ads" disclosure page (https://docs.unity.com/en-us/ads-android/4.22.0/...).
- Google Play policy research: Data safety, Advertising ID, Ads, Families, User Data, and the Families self-certified ads SDK list (Unity Ads `com.unity3d.ads:unity-ads` 4.0.1+ appears on the self-certified list).
- npm registry metadata queried read-only on 31 December 2026 (e.g. `expo@58.1.5`, `expo-router@58.1.2`, `expo-sqlite@58.0.20`, `expo-file-system@58.0.18`, `react-native-reanimated@4.7.1` peer range `react-native 0.86–0.88` + `react-native-worklets 0.13.x`).

---

## Table of contents

1. [Executive summary](#1-executive-summary)
2. [Verified current architecture](#2-verified-current-architecture)
3. [Complete screen and feature inventory](#3-complete-screen-and-feature-inventory)
4. [Existing technical debt](#4-existing-technical-debt)
5. [Database preservation assessment](#5-database-preservation-assessment)
6. [Expo SDK 58 migration plan](#6-expo-sdk-58-migration-plan)
7. [Dependency compatibility matrix](#7-dependency-compatibility-matrix)
8. [Unity Ads integration feasibility report](#8-unity-ads-integration-feasibility-report)
9. [Android native integration architecture](#9-android-native-integration-architecture)
10. [Advertising placement strategy](#10-advertising-placement-strategy)
11. [Privacy and compliance requirements](#11-privacy-and-compliance-requirements)
12. [UI/UX redesign blueprint](#12-uiux-redesign-blueprint)
13. [Performance recommendations](#13-performance-recommendations)
14. [Security findings](#14-security-findings)
15. [Testing and QA strategy](#15-testing-and-qa-strategy)
16. [Migration and release sequence](#16-migration-and-release-sequence)
17. [Risk register with severity](#17-risk-register-with-severity)
18. [Unresolved questions requiring owner decisions](#18-unresolved-questions-requiring-owner-decisions)
19. [Exact implementation order for Part 2](#19-exact-implementation-order-for-part-2)
- [Appendix A — Baseline command record](#appendix-a--baseline-command-record)
- [Appendix B — Source evidence index](#appendix-b--source-evidence-index)
- [Appendix C — Assumptions register](#appendix-c--assumptions-register)

---

## 1. Executive summary

PakiGPA is a **feature-complete, locally-first academic GPA application with a strong pure calculation core and an unusually clean small codebase for its scope**, but it is **not yet safe to ship a monetized Expo SDK 58 release**. The audit found two P0 blockers and a cluster of P1 data-integrity, compliance and release-engineering gaps that must be closed before or during the upgrade. The existing architecture is worth preserving: a pure TypeScript GPA engine, a single SQLite database (`pakigpa.db`) with versioned migrations and foreign-key cascades, a serialized write queue, typed Zod boundaries, a centralized theme token file and a coherent component kit. None of those pillars needs to be replaced.

**What is solid [C]**

- **Pure, guarded GPA engine** (`src/lib/calculator.ts`): all arithmetic is finite-guarded, rounding is half-up to 2 dp, unresolved grades are excluded rather than averaged as zero, marks take precedence over letter grades, and zero-credit denominators return `null` (rendered as `—`).
- **Database foundation** (`src/lib/database.ts`): `PRAGMA foreign_keys = ON`, `PRAGMA user_version`, one transaction per migration, idempotent v2 migration that adds `total_credits` and `target_cgpa`, and a correct FK-cascade chain `degrees → semesters → courses`.
- **Serialized writes + transactions** (`src/lib/writeQueue.ts`, `src/lib/repositories.ts`): all writes funnel through a single promise chain; multi-table destructive operations are transactional.
- **Boundaries**: Zod schemas validate forms, the settings blob and backup imports; the backup envelope is versioned (`schemaVersion: 1`); old backups missing `totalCredits`, `targetCgpa` and `lastBackupAt` are normalized on restore (`app/(tabs)/settings.tsx:86-95`).
- **Product surface**: all 14 documented features exist in some form across 14 screens + 2 layouts, 15 reusable components plus `ErrorBoundary`, 9 built-in grading scales (HEC, NUST, FAST-NUCES, COMSATS, GIKI, UET, PU, LUMS, Relative/Curve) and a validated custom scale builder.
- **Verification baseline**: `npm run typecheck` passes (exit 0); `npx jest --ci` passes 2 suites / 35 tests; `npx expo-doctor` reports 18/18 checks passed. Identity and config are consistent: `com.hamzapowerplayer.pakigpa`, EAS project `0c76f049-ec12-4c13-a250-b35585f5b1f5`, `owner: hamza3737`.

**What blocks release [C]**

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| **F-01** | **P0** | **Editing a marks-only course silently wipes its marks and grade.** The course form always initializes `mode` to `'grade'` and, on save in grade mode, sends `marksPct: null` and `gradeLetter: null` for a course that was entered by marks, converting it to “In Progress” and removing it from GPA. | `app/course/edit.tsx:45, 80-114` |
| **F-02** | **P0** | **Privacy, Terms, onboarding, Settings, README and store listing explicitly promise “no ads / no tracking / no third-party data / 100% offline”.** Shipping Unity Ads without rewriting these is a direct misrepresentation and a Google Play User Data / Ads / Data safety compliance failure. | `src/legal/documents.ts:45, 94-130`; `app/onboarding.tsx:87`; `app/(tabs)/settings.tsx:130, 329`; `README.md:5-7, 124`; `STORE_LISTING.md:14` |
| **F-03** | **P1** | **“Duplicate semester” always fails** because copied courses reuse the source course primary keys; the transaction rolls back and the UI gives no failure feedback. | `src/lib/repositories.ts:299-331` (line 321); `src/store/AppContext.tsx:290-306` |
| **F-04** | **P1** | **Restore is not fidelity-safe or fully validated.** Course `sort_order` is reset to 0; duplicate degree IDs are not filtered; custom-scale references are not checked; inserts are blind; a failed restore returns silently to a Settings flow that shows nothing. | `src/lib/repositories.ts:488-529` (line 513); `src/store/AppContext.tsx:402-447`; `app/(tabs)/settings.tsx:85-97` |
| **F-05** | **P1** | **Repository write results are ignored by most AppContext mutations**, and several UI flows show success toasts even when the database write failed; `deleteCourse` returns `true` even when no row matched. | `src/store/AppContext.tsx:216-385`; `app/course/edit.tsx:111-123, 277-280`; `src/lib/repositories.ts:406-416` |
| **F-06** | **P1** | **Deleting a custom scale that a degree uses is allowed**; affected degrees silently fall back to HEC and their GPA changes without an explicit per-degree reassignment. | `app/scales.tsx:67-86`; `src/store/AppContext.tsx:130-134`; `src/lib/repositories.ts:456-466` |
| **F-07** | **P1** | **`clearAllData` ignores the DB wipe result and clears settings anyway.** | `src/store/AppContext.tsx:450-455`; `src/lib/repositories.ts:531-548` |
| **F-08** | **P1** | **Onboarding “I’ll set this up later” (Skip) bypasses the legal acknowledgment switch yet `completeOnboarding` marks `legalAcknowledged: true`.** | `app/onboarding.tsx:41-49, 273-286`; `src/store/AppContext.tsx:162-191` |
| **F-09** | **P1** | **The release gate is red and the last recorded Android production EAS build errored at the Install dependencies phase.** `npm run audit` fails on unused dependency `expo-linking`, so `npm run verify` stops before typecheck/tests. CI pins Node 20, which SDK 58 no longer supports. | `npm run audit` output; `.github/workflows/ci.yml:16`; `build1_meta.json` |
| **F-11** | **P1** | **No consent, Data Safety, AD_ID, audience/children or privacy-policy-URL work exists yet** for the ads model, and owner decisions (target audience, legal review, consent UX) are open. | Sections 10–11, 18 |
| **F-12** | **P1** | **Unity Ads 4.22.0 + Expo SDK 58 native toolchain compatibility is unproven.** Unity docs state Kotlin 2.1.x; Expo SDK 58 uses Kotlin 2.2 / AGP 9.2.1 with R8 on by default. Unity 4.20+ ships R8 keep rules and supports AGP 9, but a build spike in test mode is mandatory before committing to the integration. | Unity integration requirements; Expo SDK 58 changelog |

**Overall verdict by area**

| Area | Status | Summary |
|---|---|---|
| GPA engine & math | **Strong** | Pure, tested, guarded; minor duplication and hard-coded 4.0 UI assumptions |
| Data layer & migrations | **Adequate, needs hardening** | Good schema/migration design; real integrity bugs in duplicate/restore/delete paths; zero DB tests |
| State & error handling | **Needs work** | Full-snapshot reload is simple and consistent, but failures are swallowed and reported as success |
| UI/UX & design system | **Adequate** | Central tokens + coherent kit; redesign needed for clarity, ads, consent, scale-agnostic display, states and a11y |
| Release engineering | **Weak** | Historic EAS build failed; audit red; CI Node unsupported; docs/store claims stale |
| Security & privacy | **At risk for ads** | Local-only data is modest risk; current legal copy becomes false the moment ads ship |
| Monetization readiness | **Not ready** | No native bridge, no consent, no Data Safety, no ad policy layer, no test-mode validation |

**Recommended path (details in Sections 6, 16 and 19)**

1. **Stabilize on SDK 54 first** — fix F-01 (P0 data loss) and the P1 data-integrity/error-reporting defects with new DB/backup tests; make `npm run verify` green and diagnose the failed EAS Android build. Optionally ship a bug-fix release (owner decision D-07) before any SDK jump.
2. **Migrate incrementally: SDK 54 → 55 → 56 → 57 → 58** with a hard verification gate at each step (`expo install --fix`, `expo-doctor`, typecheck, Jest, audit, prebuild + preview build, feature smoke, DB fixture open test). Do not jump directly; SDK 55 removes Legacy Architecture and every SDK uses major-aligned package versions. Do not opt into SDK 59 beta.
3. **Finish post-SDK cleanup** — migrate `expo-file-system/legacy` to the new API, complete Strict TypeScript API migration, validate R8 release builds, clean dead code/deps and stale docs.
4. **Redesign UI/UX incrementally** per the blueprint in Section 12 (scale-aware rings/charts/PDF, state coverage, semantic tokens, ad slots, consent surfaces), without changing the DB schema.
5. **Privacy/legal & consent before any ad code is enabled in production** — rewrite legal documents, onboarding disclosure, Settings/privacy controls, store listing, Data Safety and Play Console declarations; owner/legal sign-off required.
6. **Unity Ads as an offline-tolerant, consent-gated subsystem** via a custom Kotlin Expo Module wrapping `com.unity3d.ads:unity-ads:4.22.0` (Android only), proven in test mode with a Part 2 build spike, isolated behind an ad coordinator with conservative frequency caps, no ads in onboarding/inputs/calculations, and no core-feature dependency on network or ads.
7. **Release in stages** — internal/preview builds first, only after owner-authorized Part 2 completion; no Play submission in this phase.

**What Part 1 explicitly did not do:** no source/schema/package/config change, no installs, no SDK bump, no Unity SDK integration, no builds, no migrations, no Play submission. The only repository change produced by this phase is this report.

---

## 2. Verified current architecture

### 2.1 Runtime and toolchain [C]

| Item | Verified value | Evidence |
|---|---|---|
| Expo SDK | `~54.0.34` (Expo SDK 54; EAS build metadata reports `sdkVersion: 54.0.0`) | `package.json`; `build1_meta.json` |
| React Native | `0.81.5` | `package.json` |
| React | `19.1.0` | `package.json` |
| Language | TypeScript `~5.9.2`, `strict: true`, `noUncheckedIndexedAccess: true` | `package.json`; `tsconfig.json` |
| Navigation | Expo Router `~6.0.23`, file-based routes under `app/` | `package.json`; `app/_layout.tsx` |
| Local DB | `expo-sqlite` `~16.0.10`, synchronous API, single connection | `src/lib/database.ts` |
| Settings | `@react-native-async-storage/async-storage` `2.2.0`, key `pakigpa.settings.v1` | `src/lib/settingsStore.ts:11` |
| Validation | `zod` `^3.25.76` | `package.json`; `src/lib/validation.ts` |
| Animation / gestures | `react-native-reanimated` `~4.1.1`, `react-native-worklets` `0.5.1`, `react-native-gesture-handler` `~2.28.0` | `package.json`; `babel.config.js` |
| Charts / icons / fonts | `react-native-svg` `15.12.1`; `lucide-react-native` `1.35.0`; `@expo-google-fonts/inter` `^0.4.2` with Inter 400/500/600/700 loaded via `expo-font` | `package.json`; `src/hooks/useAppFonts.ts` |
| PDF / sharing / picker | `expo-print` `~15.0.8`, `expo-sharing` `~14.0.8`, `expo-document-picker` `~14.0.8` | `package.json`; `src/lib/export.ts` |
| Other runtime deps | `expo-blur` (iOS tab bar), `expo-constants`, `expo-font`, `expo-haptics`, `expo-linear-gradient`, **`expo-linking` (unused — causes audit failure)**, `expo-splash-screen`, `expo-status-bar`, `react-native-markdown-display` `7.0.2`, `react-native-safe-area-context` `~5.6.0`, `react-native-screens` `~4.16.0` | `package.json`; import scan; `npm run audit` |
| Dev/test deps | `jest` `^29.7.0`, `jest-expo` `~54.0.1`, `@types/jest`, `@types/react`, `@expo/cli` `54.0.23`, `@expo/ngrok`, `babel-preset-expo`, `@babel/core`, `puppeteer-core` | `package.json` |
| Fonts & splash gating | Loads four Inter weights; `SplashScreen.preventAutoHideAsync()` at module load; hides only after `ready && fontsLoaded` | `app/_layout.tsx:12-28`; `src/hooks/useAppFonts.ts` |
| Babel | `babel-preset-expo` + `react-native-worklets/plugin` | `babel.config.js` |
| Metro | Default `expo/metro-config` | `metro.config.js` |
| Audit host | Node `v26.15.1`, npm `11.21.3` (host only; not the project's CI version) | shell session |

Direct dependency footprint: 28 runtime + 10 dev dependencies. `android.permissions` is explicitly `[]` in `app.json:31`; there is currently **no network code** in `src/` or `app/` (verified by README claim and source review — all sharing/printing is local system UI).

### 2.2 Application identity, configuration and EAS [C]

| Setting | Verified value | Source |
|---|---|---|
| App name / slug | `PakiGPA` / `pakigpa` | `app.json` |
| Android package / iOS bundle ID | `com.hamzapowerplayer.pakigpa` | `app.json:25, 18` |
| Version / Android versionCode | `1.1.1` / `3` | `app.json:4, 26`; `package.json:3` |
| URL scheme | `pakigpa` | `app.json:8` |
| Orientation / UI style | `portrait` / `automatic` | `app.json:5-6` |
| Android edge-to-edge | `edgeToEdgeEnabled: true` | `app.json:30` |
| Android permissions | `[]` | `app.json:31` |
| iOS extras | `supportsTablet: true`, `buildNumber: "1.1.1"`, `ITSAppUsesNonExemptEncryption: false` | `app.json:16-22` |
| Expo plugins | Only `expo-router`, `expo-sqlite` (no `expo-splash-screen` plugin, no `expo-build-properties`, no ads plugin) | `app.json:33-36` |
| Splash config | Legacy top-level `expo.splash` object | `app.json:10-14` |
| EAS project | `projectId: 0c76f049-ec12-4c13-a250-b35585f5b1f5`, `owner: hamza3737` | `app.json:37-44` |
| EAS profiles | `development` (dev client, internal), `preview` (internal APK), `production` (app-bundle / AAB); `cli.version >= 12.0.0` | `eas.json` |
| CI | Push/PR: Node 20 → `npm ci || npm install` → `tsc --noEmit` → `jest --ci --silent` → `expo export --platform android` | `.github/workflows/ci.yml` |

**EAS build history (the only build record in the repo) [C]**

- `build1_meta.json`: build ID `d95db051-d6da-4c54-918c-ef8eafd9d2fc`, project `@hamza3737/pakigpa`, Android, profile `production`, distribution `STORE`, app version `1.1.1` (build 3), SDK `54.0.0`, status **`ERRORED`**, error code `UNKNOWN_ERROR`, message “Unknown error. See logs of the Install dependencies build phase for more information.” Created 2026-09-03; duration ~10.5 s. Artifacts: none.
- `build1_log.gz`: `file` reports plain `data`; `gzip -t` fails (“not in gzip format”, exit 1). The downloaded log is corrupt/unusable.
- `log_url.txt`: contains a long signed, expiring Google Storage URL (already expired at audit time). It is a build artifact, not a secret, but should not live in the repository.
- **Consequence:** there is **no verified successful EAS Android build** in the supplied materials, and the failure happened before compilation, in the dependency-install phase. This must be diagnosed in Part 2 before or alongside any SDK upgrade (see F-09 and Section 19 step 2).

**Release/config observations relevant to later work**

- `android.edgeToEdgeEnabled` and the top-level splash config are SDK 54-era formats; SDK 55 removes `edgeToEdgeEnabled` because edge-to-edge becomes mandatory and status-bar color/translucent props are deprecated (`sdk-55.md`). The app already uses `edgeToEdgeEnabled: true` and `expo-status-bar` only sets `style`, so no functional regression is expected there — but config cleanup is required.
- `expo-linking` is declared as a direct dependency but never imported by app code (`grep` across `app/`, `src/`, `__tests__/` returns no matches). The pre-release audit fails solely on this (`scripts/pre-release-audit.js:72`).
- `expo-router` is the only navigation library; no React Navigation imports exist outside Expo Router internals. Routes are declared explicitly in the root `Stack` and tab `Tabs` layouts, which aligns well with SDK 58's “declare tabs/screens” rule.

### 2.3 Navigation graph and route files [C]

`app/_layout.tsx` composes `ErrorBoundary → SafeAreaProvider → AppProvider → RootNavigator`. `RootNavigator` waits for `ready && fontsLoaded`, hides the splash, redirects to `/onboarding` whenever `!settings.onboardingDone` (except while on `/onboarding` or `/legal/*`), renders `StatusBar` with theme-aware `style`, and declares a `Stack` (`headerShown: false`, `animation: 'fade_from_bottom'`) containing:

| Stack screen | Presentation | Notes |
|---|---|---|
| `(tabs)` | stack root | 4 bottom tabs: Home, Planner, Trends, Settings |
| `onboarding` | stack | `gestureEnabled: false` |
| `semester/new` | modal | `slide_from_bottom` |
| `semester/[id]` | stack | detail/actions |
| `course/edit` | modal | `slide_from_bottom`; add/edit/delete course |
| `degrees` | stack | multi-degree management |
| `scales` | stack | scale browser + custom scale entry |
| `scale-builder` | modal | `slide_from_bottom` |
| `support` | stack | developer support/contact/rating/share |
| `legal/terms`, `legal/privacy` | stack | in-app legal documents |

Tab layout (`app/(tabs)/_layout.tsx`): four `Tabs.Screen`s — `index` (Home), `planner`, `trends`, `settings` — each with icon and `tabBarAccessibilityLabel`. iOS tab bar uses `expo-blur` `BlurView` (`tint`, `intensity={55}`) as `tabBarBackground`; Android uses `theme.colors.tabBar`. There is **no `newArchEnabled` flag** in `app.json` (SDK 54 defaults to the New Architecture; SDK 55 removes the option entirely).

Route inventory: **14 screens + 2 layouts** (16 route files):

`app/(tabs)/index.tsx`, `app/(tabs)/planner.tsx`, `app/(tabs)/trends.tsx`, `app/(tabs)/settings.tsx`, `app/(tabs)/_layout.tsx`, `app/_layout.tsx`, `app/onboarding.tsx`, `app/semester/new.tsx`, `app/semester/[id].tsx`, `app/course/edit.tsx`, `app/degrees.tsx`, `app/scales.tsx`, `app/scale-builder.tsx`, `app/support.tsx`, `app/legal/privacy.tsx`, `app/legal/terms.tsx`.

### 2.4 Data flow and state architecture [C]

```
Screens (app/*)
   │  useApp() context hooks
   ▼
AppProvider (src/store/AppContext.tsx)
   │  loadSettings()  ← AsyncStorage key pakigpa.settings.v1 (Zod-validated)
   │  reload()        ← reads ALL 4 tables synchronously after every mutation
   │  computes activeDegree, activeScale, semesterSummaries, cumulative via useMemo
   ▼
repositories.ts (CRUD, backup dump/restore, wipe)
   │  writeQueue.run(task) — serialized promise chain, never rejects; returns boolean
   ▼
database.ts — getDb(): SQLite.openDatabaseSync('pakigpa.db') + migrate() once per process
```

- **Initialization:** `loadSettings()` (defaults on missing/invalid/JSON error) → `setHapticsEnabled` → `reload()` (four synchronous `getAll*` queries) → `ready = true` (`AppContext.tsx:92-105`).
- **Active selection:** `activeDegree = degrees.find(id === settings.activeDegreeId) ?? degrees[0] ?? null` (`:136-139`). `activeScale = resolveScale(activeDegree?.scaleId ?? DEFAULT_SCALE_ID)`; `resolveScale` falls back to the HEC built-in scale for any unknown ID (`:130-134, 71-75`).
- **Derived GPA pipeline:** `semesterSummaries` filters semesters by active degree, sorts by `sortOrder`, resolves each course through the active scale and computes semester summaries; `cumulative = computeCumulative(summaries)` (`:146-160`). GPA is always recomputed at read time — grade points are never stored stale against a scale.
- **Mutations:** every mutation is async, goes through a repository function → `writeQueue.run`, and (on the happy path) calls `reload()` to replace the entire in-memory snapshot. Several methods return `Result<T>` for validation errors (`addDegree`, `addSemester`, `addCourse`, `saveCustomScale`); most others return `Promise<void>` and discard the repository boolean (`renameDegree`, `deleteDegree`, `setDegreeScale`, `editSemester`, `removeSemester`, `moveSemester`, `cloneSemester`, `editCourse`, `removeCourse`, `removeCustomScale`, `applyBackup`, `clearAllData`).
- **Settings writes:** `persistSettings` updates state then fire-and-forget `saveSettings`; `setSettings` calls `saveSettings` **inside the React state updater** (`:113-123`), so side effects can run twice under StrictMode dev double-invocation. `saveSettings` validates and catches its own errors (logs only). `completeOnboarding` writes `onboardingDone`, `activeDegreeId`, `legalAcknowledged` in one object and saves.
- **Store memoization:** `value = useMemo(...)` with dependency list including all state, callbacks and derived data (`AppContext.tsx:457+`); consumers re-render on any snapshot change.
- **Backup:** `buildBackup()` produces `{ app: 'PakiGPA', schemaVersion: 1, exportedAt, degrees, semesters, courses, customScales, settings }`. `applyBackup()` filters orphaned semesters/courses, normalizes `activeDegreeId`, calls `restoreAll`, and only then persists settings and reloads. `restoreAll` wipes + re-inserts all four tables in one `withTransactionSync`.

### 2.5 GPA engine behavior [C]

`src/lib/calculator.ts` (pure functions only):

| Function | Behavior | Lines |
|---|---|---|
| `roundTo(value, dp)` | finite check; returns 0 for invalid input; half-up via `Math.round((value + EPSILON) * 10^dp)` | 27-33 |
| `normalizeLetter` / `findGradeByLetter` | trim, uppercase, strip spaces; exact match against scale letters | 36-47 |
| `findGradeByPct` | clamps 0–100, inclusive band match, falls back to nearest band below on gaps | 49-65 |
| `isInProgress` | no letter and no marks → in progress | 72-75 |
| `resolveCourse` | in-progress → points null, unresolved false; **marks first**, then letter; unresolvable → `unresolved: true`; excluded from totals | 83-103 |
| `computeSemesterSummary` | credit-weighted; only positive finite credits with points count; null GPA when no gradable credits; `unresolvedCount` tracked locally but **not returned** | 110-129 |
| `computeCumulative` | sums across summaries; 2 dp credit-hours and GPA; null if no credits | 131-148 |
| `projectCgpa` | completed + planned points/credits; ignores planned points outside 0–4 or credits ≤ 0; null if no credits | 165-180 |
| `requiredAverage` | rejects non-finite, ≤0 credits, target outside 0–4; clamps needed to 0–4; rounds 2 dp | 187-205 |
| `completedTotals` | returns rounded credits + points | 208-219 |
| `formatGpa` | `null → '—'`, else 2 dp | 222-224 |

Notable: grade points are validated up to **5.0** for custom scales (`validation.ts:62`), but `projectCgpa` rejects planned `points > 4` and `requiredAverage` clamps targets to `<= 4`; UI components hardcode `/4` (see F-14). `computeSemesterSummary` computes `unresolvedCount` but does not expose it to callers, so unresolved grades are silently excluded from UI totals (README claims they are “surfaced to the user”).

### 2.6 Data model and schema [C]

`DB_NAME = 'pakigpa.db'` (`src/lib/database.ts:8`). Migration v1 creates:

| Table | Columns | Constraints / indexes |
|---|---|---|
| `degrees` | `id TEXT PRIMARY KEY NOT NULL`, `name TEXT NOT NULL`, `scale_id TEXT NOT NULL`, `created_at TEXT NOT NULL`; v2 adds `total_credits REAL`, `target_cgpa REAL` | `scale_id` is **not** a foreign key (built-ins live in code, customs in DB) |
| `semesters` | `id TEXT PRIMARY KEY NOT NULL`, `degree_id TEXT NOT NULL`, `name TEXT NOT NULL`, `term TEXT`, `sort_order INTEGER NOT NULL`, `created_at TEXT NOT NULL` | `degree_id REFERENCES degrees(id) ON DELETE CASCADE`; index `idx_semesters_degree(degree_id, sort_order)` |
| `courses` | `id TEXT PRIMARY KEY NOT NULL`, `semester_id TEXT NOT NULL`, `name TEXT NOT NULL`, `credit_hours REAL NOT NULL`, `grade_letter TEXT`, `marks_pct REAL`, `sort_order INTEGER NOT NULL`, `created_at TEXT NOT NULL` | `semester_id REFERENCES semesters(id) ON DELETE CASCADE`; index `idx_courses_semester(semester_id, sort_order)` |
| `custom_scales` | `id TEXT PRIMARY KEY NOT NULL`, `name TEXT NOT NULL`, `university TEXT`, `kind TEXT NOT NULL`, `grades_json TEXT NOT NULL`, `note TEXT`, `created_at TEXT NOT NULL` | no FK to/from other tables; `isBuiltin` is **not persisted** (maps to `false` on read) |

Migration mechanics (`database.ts:78-91`): `PRAGMA foreign_keys = ON` at every `migrate()` call (before reads of `user_version`), then for each migration with `version > current`, `db.withTransactionSync(() => { migration.up(db); PRAGMA user_version = version; })`. Migration v2 is idempotent: it inspects `PRAGMA table_info(degrees)` and only adds missing columns (`:63-73`). `getDb()` lazily opens the sync database and runs `migrate()` once per process (`:93-99`); `closeDbForTests()` exists as a test hook (`:102-107`). There is no WAL setting, no `PRAGMA integrity_check`, no migration test and no backup-before-migration mechanism.

The JSON dump shape (`repositories.ts:472-486`) mirrors the tables. Backup validation (`validation.ts:102-158`) requires `app: 'PakiGPA'`, `schemaVersion: 1`, ISO-ish `exportedAt`, non-empty IDs, bounded names/credits/marks, custom scale grades array (≤200? schema caps points 0–5, pct 0–100) and `isBuiltin` boolean. It does **not** enforce cross-record references, uniqueness of IDs, or grade-band continuity/coverage.

### 2.7 UI component and design-token layer [C]

- **Tokens** (`src/lib/theme.ts`): single palette (`indigo500/600`, `teal400/500`, success/warning/danger, cream, charcoal indigo, text colors), spacing scale (4→48), radius (`sm 8` … `full 999`), typography scale, font map (Inter weights), light/dark `colors` objects, `shadows`, and `MIN_TOUCH_TARGET = 44`. `useTheme()` exposes the resolved theme (system/light/dark preference) to screens and components.
- **Reusable components** (`src/ui/components/`): `Button`, `Card` (+ `SectionTitle`, `StatChip`), `EmptyState`, `GpaRing`, `GradePicker`, `Header`, `LegalContent`, `ModalSheet`, `Screen`, `SettingsRow`, `Skeleton`, `TermBadge`, `TextField`, `TrendChart`; plus `src/ui/ErrorBoundary.tsx`.
- **Hard-coded visuals outside tokens:** `GpaRing` success/warning gradients and `/4` assumption (`GpaRing.tsx:13-15, 37, 65`); `TrendChart` fixed `0–4.0` axis and literal `#7C74F2` (`TrendChart.tsx:50, 70, 92, 114, 233`); Home hero gradient literals (`app/(tabs)/index.tsx:104-108`); `LinearGradient` colors; Android/iOS tab bar RGBA literals (`app/(tabs)/_layout.tsx:27-31`).
- **Accessibility baseline:** many interactive elements carry `accessibilityRole`/`accessibilityLabel`/`accessibilityState` (e.g., Home semester rows, buttons, tab icons, grade picker); `Button` uses `MIN_TOUCH_TARGET`; several action icon buttons are explicitly ≥44 pt (`semester/[id].tsx` `ActionIcon`). No automated a11y tests, no verified device reader pass, and dynamic-type / reduced-motion behavior is unverified (README itself lists screen-reader walkthrough as “requires real device”).
- **Stitch reference design:** `stitch-designs/stitch_pakigpa_mobile_app_ui/academic_clarity/DESIGN.md` defines an “Academic Clarity” palette (indigo/teal, surface tiers, outline tokens) that partially aligns with `theme.ts`; it is design reference, not wired into the runtime.

### 2.8 Verification baseline (actual results, 31 Dec 2026) [C]

All commands were run in `/home/hamzapowerplayer/Desktop/Pakigpa/PakiGPA-main` without modifying project files.

| Command | Result | Details |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS**, exit 0 | No diagnostics. |
| `npx jest --ci` | **PASS**, exit 0 | 2 suites, 35 tests, 0 snapshots, ~0.7 s (`__tests__/unit/calculator.test.ts`, `__tests__/unit/validation.test.ts`). |
| `npm run audit` | **FAIL**, exit 1 | “FAIL unused dependency: expo-linking” / “AUDIT FAILED — 1 issue(s)”. Every other check passed (dependency usage, zip?/asset checks, icons, splash, package+bundle IDs, `android permissions: []`, no type suppressions, no bare `any`, PNG signatures). |
| `npm run verify` | **FAIL**, exit 1 | Defined as `npm run audit && npm run typecheck && npm test`; stops at the audit failure (this run did **not** reach typecheck/tests; those were run separately above). |
| `npx expo-doctor` | **PASS**, exit 0 | “18/18 checks passed. No issues detected!” |
| `file build1_log.gz` | Informational | `data` (not gzip; `gzip -t` previously failed). |
| `build1_meta.json` | Informational | Historic EAS Android production build: status `ERRORED`, `UNKNOWN_ERROR`, install-dependencies phase. |
| `docs/upgrade` | Did not exist before this report | Created solely by this report. |

Additional confirmed documentation discrepancies (see Section 4): `README.md` says 34 tests (actual 35), lists `react-native-chart-kit` (not installed), claims course reorder (only semesters can be reordered), says “no ads/no ads/AdMob not installed” as a product decision, and calls the app “100% offline / no internet dependency”; `STORE_LISTING.md:14` says “NO ADS, NO SUBSCRIPTION”; `README.md:59, 74, 32, 13, 5-7, 124`; `app/(tabs)/settings.tsx:130, 329`; `app/onboarding.tsx:87`.

---

## 3. Complete screen and feature inventory

### 3.1 Screen / route inventory [C]

| Area | Route file | Purpose | Key components / dependencies | Verified gaps relevant to upgrade |
|---|---|---|---|---|
| Root layout | `app/_layout.tsx` | Providers, font/splash gate, onboarding redirect, stack declarations, status bar | `ErrorBoundary`, `SafeAreaProvider`, `AppProvider`, `Stack`, `StatusBar`, `SplashScreen` | No ad/consent provider; only status-bar `style` set; route list must be revalidated under SDK 58 Router |
| Tabs layout | `app/(tabs)/_layout.tsx` | Four tabs: Home, Planner, Trends, Settings | `Tabs`, `BlurView` (iOS tab background), `lucide-react-native` | RGBA/blur literals outside tokens; iOS-only blur; no tablet/landscape adaptation |
| Home | `app/(tabs)/index.tsx` | Active degree hero GPA ring, cumulative card, semester list, add-semester CTA, PDF export | `GpaRing`, `Card`, `Button`, `EmptyState`, `TermBadge`, `FlatList`, `shareTranscriptPdf`, toasts, haptics | Ring hardcodes `/4`; export failure paths not surfaced consistently; no visible unresolved-grade indicator; no pull-to-refresh/undo |
| Planner | `app/(tabs)/planner.tsx` | What-if CGPA projection and target-CGPA finder | Local row state, `requiredAverage` call path duplicated, `TextField`, selectors | Hardcoded 4.0 bounds/messaging; scenarios are volatile; `rowValidityRef` mutated in `useMemo` |
| Trends | `app/(tabs)/trends.tsx` | GPA by semester chart and trend cards | `TrendChart`, `ScrollView` | Hardcoded 0–4 axis; all-semester map in ScrollView; only graded semesters charted; no scale-aware axis |
| Settings | `app/(tabs)/settings.tsx` | Theme, haptics, backup/restore, active degree link, scales, clear data, support links, legal, version | `SettingsRow`, `Switch`, segmented theme control, DocumentPicker, Alert, `shareBackupJson` | Backup/restore feedback gaps; stale “no tracking/100% offline” copy; no ad/privacy controls for the ads model |
| Onboarding | `app/onboarding.tsx` | 4-step introduction, profile/scale/degree setup, legal acknowledgment | Step indicator, scale cards, switch, buttons | Step-0 Skip bypasses acknowledgment; “no login, no internet, no ads” copy; no future ads/consent disclosure |
| New semester | `app/semester/new.tsx` | Modal to create a semester in the active degree | `TextField`, `ModalSheet`, validation | No term/duplicate-name guidance; validation differs from edit screen |
| Semester detail | `app/semester/[id].tsx` | Semester summary, course list, add/edit course, edit/duplicate/reorder/delete semester | `ActionIcon`, `GradePicker`, haptics, Alert | Duplicate fails via PK bug; reorder is semester-only (no course reorder); no failure toast for ignored writes |
| Course editor | `app/course/edit.tsx` | Create/edit/delete a course (grade letter or marks) | `TextField`, `GradePicker`, chips, Alert toast | P0 marks-mode reset bug; duplicate parser bypasses schema bounds; success toast regardless of write result |
| Degrees | `app/degrees.tsx` | List, add, rename, switch, delete, set scale/target/credits per degree | `ModalSheet`, `Alert`, `resolveScale` | Scale deletion fallback can silently alter this screen's GPAs; `targetCgpa` display assumes 4.0 in places |
| Scales | `app/scales.tsx` | Built-in scale reference and custom scale list/edit/delete | `Card`, accordion, `Alert` | Custom scale deletion lacks per-degree impact reassignment; no validation badge for malformed stored JSON |
| Scale builder | `app/scale-builder.tsx` | Create/edit custom grading scale with grade rows, pct bands, points | `TextField`, dynamic rows, Zod validation, `Button` | Row keys/sequence module-level; dense form; no preset import/clone-from-built-in; band-gap visualization absent |
| Support | `app/support.tsx` | Contact, rate app, share, about/support links | `Linking`, `Share`, `Card` | Share copy repeats “100% offline, private and free” claim; no ads disclosure |
| Privacy policy | `app/legal/privacy.tsx` | Renders legal document | `LegalContent` | Hard-coded effective date `28 August 2026`; claims no data/ads/trackers |
| Terms | `app/legal/terms.tsx` | Renders legal document | `LegalContent` | Hard-coded effective date; “no ads” clause |
| Error boundary | `src/ui/ErrorBoundary.tsx` | Fallback for render errors | `ErrorBoundary` | No crash reporting by design; UX recovery path is minimal (assumption: restart only) |
| Components (15) | `src/ui/components/*` | `Button`, `Card` + `SectionTitle` + `StatChip`, `EmptyState`, `GpaRing`, `GradePicker`, `Header`, `LegalContent`, `ModalSheet`, `Screen`, `SettingsRow`, `Skeleton` (unused), `TermBadge`, `TextField`, `TrendChart` | — | Hardcoded `/4` in `GpaRing`/`TrendChart`; `Skeleton` and `src/lib/advanced.ts` dead; component visual tokens partially bypassed |

Counts [C]: **16 route files = 14 screens + 2 layouts**; **15 reusable components + `ErrorBoundary`**; **9 built-in scales** (`builtin-hec` default, `builtin-nust`, `builtin-fast`, `builtin-comsats`, `builtin-giki`, `builtin-uet`, `builtin-pu`, `builtin-lums`, `builtin-relative`); **2 unit test suites / 35 tests**.

### 3.2 The 14 documented features — audit

Each subsection follows the same fields: **Current behavior / Architecture / Limitations / UI/UX shortcomings / Bugs / Performance / Improvements / Regression risks**. Evidence is confirmed from source unless marked [A] (unverified/assumption) or [R] (recommendation).

#### F3.1 Semester GPA

- **Current behavior [C]:** Each semester in the active degree is converted to a weighted GPA from its courses using the active scale; courses with neither letter nor marks are “In Progress”; marks take precedence over a letter (`src/lib/calculator.ts:83-129`). Home shows the active degree's semester list with summaries; semester detail summarizes one semester (`app/(tabs)/index.tsx`, `app/semester/[id].tsx`).
- **Architecture [C]:** `computeSemesterSummary` in `calculator.ts` iterates resolved courses, weights `grade.points × credit_hours`, rounds credits and GPA to 2 dp, returns `null` GPA when no positive-credit gradable courses exist. `AppContext` recomputes summaries via `useMemo` over the active degree's semesters every time the snapshot or scale changes.
- **Limitations [C]:** Only the active degree's scale is used; a hidden custom-scale mismatch can shift results. `unresolvedCount` is computed inside `computeSemesterSummary` but not returned, so unresolved grades are silently excluded from totals and not surfaced despite README claims. `roundTo` rounds each summary credit total separately, then cumulative weights rounded semester credits; acceptable at 2 dp but not documented as policy. `GpaRing` renders `/4` and “out of 4.0” even on >4.0 custom scales (`GpaRing.tsx:37, 65`).
- **UI/UX shortcomings [C]:** No per-semester GPA breakdown (credits counted / excluded / unresolved); no inline warning when courses are unresolved; add/edit flows don't preview the resulting GPA; `null` GPA renders as `—` but without explanation; semester cards lack quick “add course” affordance in some empty states (confirmed on Home list vs detail flow).
- **Bugs [C/P1]:** Duplicate-semester action fails due PK reuse (F-03), so duplicating a semester never yields a new semester. Scale deletion silently falls back to HEC, changing semester GPAs without notice (F-06). Course edit marks-mode reset changes semester GPA (F-01).
- **Performance [C]:** O(courses in degree) recomputation per snapshot; trivial for realistic degrees. Full snapshot reload on every mutation is the dominant cost, not the arithmetic.
- **Improvements [R]:** Return `unresolvedCount`/excluded credits; preview GPA in course and semester editors; make summary components scale-aware (`maxGpa` from active scale); show an explicit “X courses not counted” row linking to unresolved courses; lock semester GPA display to the degree's scale name.
- **Regression risks:** Changing rounding/precision can alter existing GPAs by 0.01; returning unresolved counts must not change totals; scale-aware display must still label legacy degrees correctly.

#### F3.2 Cumulative GPA

- **Current behavior [C]:** Cumulative GPA aggregates semester summaries across the active degree; null if no credits; Home hero and degree cards show it (`computeCumulative`, `calculator.ts:131-148`; `app/(tabs)/index.tsx`; `app/degrees.tsx`).
- **Architecture [C]:** `computeCumulative` sums per-semester rounded credits/points and rounds the quotient to 2 dp. `completedTotals` exposes credits/points for planning. Derived only at read time; never stored.
- **Limitations [C]:** No “all degrees” rollup (by design: each degree has its own scale); no explicit “credits completed / credits required” progress on Home hero despite `total_credits`; target CGPA shown inconsistently and assumed ≤4.0 in UI copy. Semester credit rounding before aggregation is an unstated policy.
- **UI/UX shortcomings [C]:** Hero focuses on GPA ring without progress-to-degree context; no empty/in-progress explanation at cumulative level; no comparison of cumulative vs target on Home; degree switcher prominence is limited (switch is on the degrees screen).
- **Bugs [C]:** Scale mismatch fallback after custom-scale deletion silently mutates cumulative GPA (F-06); marks-mode reset changes cumulative GPA (F-01); restore resets course order and can corrupt structure (F-04).
- **Performance [C]:** O(semesters) on top of summary computation; negligible. `useMemo` dependencies include the whole snapshot, so unrelated mutations recompute.
- **Improvements [R]:** Add degree-progress meter (completed vs required credits) and explicit target comparison; display active-scale name and max GPA beside cumulative; show a compact unresolved badge; document rounding policy and cover with tests.
- **Regression risks:** Introducing credit rounding changes can shift historical cumulative values; tests must pin current behavior or explicitly version a calculation-policy change.

#### F3.3 Pakistani university scales

- **Current behavior [C]:** Nine built-in scales are defined in `src/lib/builtinScales.ts:126-219`: HEC (default, `DEFAULT_SCALE_ID = 'builtin-hec'`, `:221`), NUST, FAST-NUCES, COMSATS, GIKI, UET, PU, LUMS, and Relative/Curve. Users browse them read-only in `app/scales.tsx`; degrees select one via `degrees.tsx`/onboarding; `resolveScale` maps IDs to built-ins or custom scales and falls back to HEC.
- **Architecture [C]:** Pure data tables (`GradingScale` with grade bands and points) resolved at read time; built-ins are compiled into the app and never stored in SQLite. Custom scales live in `custom_scales` and merge into the same resolver.
- **Limitations [C]:** No per-university source/version metadata or last-verified date on built-in tables; users cannot clone and tweak a built-in (must build from scratch); no support for multi-criteria weighting (e.g., relative grading with class mean) — `builtin-relative` is a static curve table; marks-mode matching uses band lookup, so overlapping/gapped custom bands are not diagnosed. Scale IDs are not enforced by DB FK, and built-in tables can't be updated without an app release.
- **UI/UX shortcomings [C]:** Read-only accordion is text-dense and makes comparing tables hard; no search or “which scale fits my university?” guidance; no preview of how a sample GPA maps; active degree's scale is not prominently pinned.
- **Bugs [C]:** Deleting a custom scale referenced by a degree leaves the degree pointing at a missing ID; resolver silently uses HEC (F-06). `mapCustomScale` parses `grades_json` without Zod and only checks array-ness (`repositories.ts:85-103`), so malformed persisted rows can surface unvalidated grade entries.
- **Performance [C]:** Trivial static arrays; resolver is O(scales) per lookup and called through memoized active-scale selection. No issue.
- **Improvements [R]:** Add source/version/date metadata and a “clone built-in” path; validate stored custom grades on read (Zod) and quarantine invalid rows instead of crashing/ignoring; block or reassign custom-scale deletion via degrees UI; surface active scale on Home/Planner/Trends.
- **Regression risks:** Any change to built-in tables alters GPAs for existing users; treat corrections as versioned migrations or new scale IDs with explicit user choice. Tightening resolver fallback can make previously visible GPAs null — needs migration UX.

#### F3.4 Custom scale builder

- **Current behavior [C]:** `app/scale-builder.tsx` creates/edits a custom scale: name, university, kind, note, and rows of letter/points/min/max percentage. Rows can be added/removed, validated with `customScaleSchema`, saved via `AppContext.saveCustomScale` → repository → `custom_scales`; list and delete live in `app/scales.tsx`.
- **Architecture [C]:** Form state is local React state with keys generated by a module-level sequence; persistence serializes grades to JSON in `grades_json` inside `custom_scales`; retrieval parses JSON back (`repositories.ts:85-103`); validation schema caps grade points 0–5 and pct 0–100 (`validation.ts:102-158` area; exact custom schema lines previously reviewed).
- **Limitations [C]:** No validation that percentage bands are contiguous/non-overlapping or cover 0–100; no duplicate-letter check visible in UI; cannot clone built-in or import; editing existing custom scales keeps no version history; invalid persisted JSON only returns `null` and hides scale silently; row count/ordering limits not surfaced in UI.
- **UI/UX shortcomings [C]:** Dense spreadsheet-like form on a phone modal; no live preview of a grade lookup or GPA example; error messages exist but band-level issues are not visually highlighted on a 0–100 track; destructive row removal lacks undo; keyboard/scroll ergonomics unverified.
- **Bugs [C]:** `mapCustomScale` does not schema-validate; a scale in use can be deleted (fallback HEC, F-06); module-level row sequence is benign but makes deterministic tests harder. [A] No confirmed crash from malformed JSON because parse failure returns `null`; downstream null-scale handling was not stress-tested.
- **Performance [C]:** Small forms and JSON payloads; negligible. Re-render cost from parent context updates is minor.
- **Improvements [R]:** Validate coverage/gaps/overlap and show a visual band track; clone-from-built-in and duplicate-scale actions; save-time integrity checks with a “used by N degrees” confirmation; Zod-validate on read with repair/quarantine path; add unit tests for band edge cases.
- **Regression risks:** Stricter validation could reject existing user scales that currently save; any new rule must run on create/edit and have a non-destructive legacy-read policy. Changing stored JSON shape needs a migration/version field.

#### F3.5 Semester and course management

- **Current behavior [C]:** Users create semesters (`semester/new.tsx`), view a semester and its courses (`semester/[id].tsx`), add/edit/delete courses (`course/edit.tsx`), edit/rename/duplicate/reorder/delete semesters from the detail action bar (`semester/[id].tsx:200-217`). Semester ordering uses `sort_order`; courses also carry `sort_order` but no UI reorders courses.
- **Architecture [C]:** `semesters` and `courses` tables with FK cascade from degree and semester; repositories use write-queue serialized writes; semester/course CRUD methods in repositories; `AppContext` methods call them and reload the full snapshot. `newId()` generates IDs. `duplicateSemester` intends to copy a semester with its courses.
- **Limitations [C]:** Course reorder is missing despite README claim (`README.md:13`; no `reorderCourse`/`moveCourse` exists in code). No bulk add/paste/import of courses; no course duplication; no semester archive; no validation against duplicate course names or credits > typical bounds; moving a course between semesters unsupported; editing semester name ignores empty-name validation (`semester/[id].tsx:112-122` vs new-semester validation in `semester/new.tsx:28-53`).
- **UI/UX shortcomings [C]:** Semester action bar packs edit/duplicate/reorder/delete as icon actions; destructive actions rely on system alerts; no undo for delete; long course lists have no search/filter; grade entry flow is modal per course; no quick-add next course; sort/reorder affordance is not discoverable and is semester-only.
- **Bugs [C]:** **P0:** editing a marks-only course always opens in grade mode and saving clears marks/letter, turning it into “In Progress” (`course/edit.tsx:45, 80-114`). **P1:** `duplicateSemester` reuses source course primary keys (`repositories.ts:299-331`, line 321), causing a PK collision and transaction rollback; UI ignores the failure. **P1:** edit success toast shows even if DB update fails (`course/edit.tsx:111-123`); delete shows success even if no row was deleted (`:277-280`); `deleteCourse` returns `true` even when no row matched (`repositories.ts:406-416`). Edit parser duplicates `parseNumberSafe` and bypasses range validation (`course/edit.tsx:295-301`). **P1:** restore resets course `sort_order` to 0 (`repositories.ts:488-529`, line 513).
- **Performance [C]:** Each mutation triggers full reload of all four tables (`AppContext.tsx:85-90`); fine at small scale, grows with degree count. List rendering uses `FlatList` on Home; semester detail rendering should be checked for large lists [A].
- **Improvements [R]:** Fix editor mode initialization from existing course data and unify parsing/validation; make write results propagate to toasts and return `Result` consistently; implement duplicate with fresh IDs and verify count; add course reorder and move-between-semesters; add safe delete with undo/snackbar or confirmations; add semester name validation parity; add bulk course entry or import later.
- **Regression risks:** Fixing editor mode must preserve a deliberate user switch from marks to grade (only clear the opposite field when the user actually changes mode, not when opening). Adding course sort UI must preserve legacy `sort_order` values; restore fix should normalize missing/duplicate orders without breaking old backups.

#### F3.6 Multiple-degree management

- **Current behavior [C]:** `app/degrees.tsx` lists degrees, adds a degree (name, scale, optional total credits/target CGPA), switches active degree, sets scale, renames, deletes with cascade confirmation. Settings links to it; onboarding can create the first degree. `activeDegree` falls back to first degree if settings point at a missing ID (`AppContext.tsx:136-139`).
- **Architecture [C]:** `degrees` table with `scale_id`, `total_credits`, `target_cgpa` (v2); semesters cascade on delete; active degree stored in settings blob under `pakigpa.settings.v1`; all GPA computations scoped to active degree only.
- **Limitations [C]:** No aggregate dashboard across degrees; switching active degree is buried in a separate screen (Home has no quick switcher); no degree duplication or archive; no graduation/completion state; target CGPA assumed ≤4.0 by schema/UI; scale change has no “recompute preview”; setting unknown scale IDs only possible via bad data and resolves silently to HEC.
- **UI/UX shortcomings [C]:** Degree rows mix display and editing with modal/alert flows; switching active state may not be obvious after returning Home; delete degree is irreversible with cascading semester/course loss and no typed confirmation/undo; empty states for no degrees are split between onboarding and screen.
- **Bugs [C]:** `renameDegree`/`deleteDegree`/`setDegreeScale` discard repository results (`AppContext.tsx:216-385`); delete can appear successful despite failure. Removing a custom scale leaves degrees referencing it (F-06). [A] Settings `activeDegreeId` is normalized on load only via fallback logic; no explicit repair of stale setting is persisted.
- **Performance [C]:** Each switch/mutation reloads all degrees/semesters/courses/custom scales; O(total data), not O(active degree). Acceptable initially; can matter with many degrees.
- **Improvements [R]:** Add recent-degree switcher on Home/Settings header; preview GPA impact before scale changes; guard degree delete with cascade counts and typed/strong confirmation; validate scale assignment on save; compute active-degree slices in selectors and avoid full reloads.
- **Regression risks:** Changing active-degree fallback/order can surprise users with multiple degrees; any scale reassignment prompt must not silently alter existing GPAs. Degree ID/EAS data compatibility must be preserved in backups.

#### F3.7 What-if planner

- **Current behavior [C]:** `app/(tabs)/planner.tsx` lets the user add planned future course rows (likely name, credits, expected grade) and projects a hypothetical CGPA from completed totals plus planned points/credits. Row state is local component state, not persisted.
- **Architecture [C]:** Uses `completedTotals` from the calculator and local projection logic. `projectCgpa` exists in `calculator.ts:165-180` but the planner duplicates the projection formula locally (`planner.tsx:93-107` per audit evidence) instead of calling it. `rowValidityRef` is mutated during `useMemo` and read during render.
- **Limitations [C]:** Scenarios are volatile and lost on tab unmount/app restart; no named scenarios or “apply to real courses”; projection rejects planned points >4 and is not scale-aware for custom scales up to 5.0; no explicit handling of unresolved existing courses; no credit-load limits or term grouping.
- **UI/UX shortcomings [C]:** Inline rows with target inputs compete for space; hardcoded “perfect 4.0” messaging and `/4` assumptions; no quick-add presets for common grades or credit values; result lacks a clear delta vs current CGPA and required-average explanation; invalid rows may lack clear inline errors; dense on small screens/keyboard.
- **Bugs [C]:** Mutating a ref during render (`useMemo`) is unsafe under concurrent rendering/Strict Mode and can produce stale validity state; duplicated formula can drift from `calculator.ts` (already diverges on >4.0 scales); volatile rows disappear unexpectedly if navigation unmounts the tab (assumption on tab behavior needs device confirmation [A]); target inputs appear hardcoded to 0–4.
- **Performance [C]:** Inline row updates recompute local projection over rows; trivial for small N; ref mutation is a correctness smell, not a measured slow path.
- **Improvements [R]:** Call shared calculator functions with `maxPoints` derived from active scale; replace ref mutation with pure derived values; persist drafts (or at least keep state in context/AsyncStorage) and support named scenarios; add delta/required-average cards and “add as real course/semester” optional action; make target bound scale-aware.
- **Regression risks:** Persisting scenarios introduces new storage keys/schema and must not touch `pakigpa.settings.v1` incompatibly; using scale-aware max points changes behavior for custom >4.0 scales (intentional but needs explanation/tests); converting drafts to real courses must validate against semester/course schemas.

#### F3.8 Target CGPA finder

- **Current behavior [C]:** Planner computes the average GPA needed in remaining credits to reach a target CGPA using `requiredAverage` logic (`calculator.ts:187-205`), with target clamped 0–4 and needed average clamped 0–4; UI presents target inputs and messaging such as “perfect 4.0”.
- **Architecture [C]:** Pure `requiredAverage` function exists and is unit-tested, but planner duplicates related formula locally; inputs are local component state; completed credits/points come from active degree.
- **Limitations [C]:** Not scale-aware for custom scales whose maximum exceeds 4.0; clamps needed average to 0–4, so impossible targets display as 4.0 instead of “not achievable”; no remaining-credits input validation/guidance tied to degree `total_credits`; no explanation of assumptions (completed credits only, all remaining credits at planned average); target 0.00 edge behavior not surfaced.
- **UI/UX shortcomings [C]:** No visual gap-to-target indicator or achievable/impossible state; no “remaining credits” helper derived from degree total credits; target input hardcoded bounds; lacks examples/presets; result copy may feel like a guarantee rather than a projection.
- **Bugs [C]:** Duplicated formula path risks divergence from `requiredAverage`; hardcoded 0–4 clamp misreports feasibility on >4.0 scales; no confirmed crash but feasibility messaging is wrong when required average exceeds max (it clamps instead of flagging impossible). [C] Based on `requiredAverage` clamping needed to 0–4 and UI 4.0 copy.
- **Performance [C]:** Trivial arithmetic local to screen; no concern.
- **Improvements [R]:** Use scale max points and return `{needed, achievable, remainingCredits}` metadata; display impossible states; prefill remaining credits from `degrees.total_credits`; add unit tests for impossible/below-min/zero-remaining/scale>4 cases; keep planner and finder calculations in one shared module.
- **Regression risks:** Changing clamp behavior affects any existing expectations/tests; new result object shape must keep numeric formatting stable; scale-aware feasibility is a deliberate behavior change on custom scales.

#### F3.9 Academic trend charts

- **Current behavior [C]:** `app/(tabs)/trends.tsx` renders a semester-GPA line/area chart (`TrendChart`) plus summary cards over semesters of the active degree; semesters without GPA are filtered out of the chart (`trends.tsx:20-24, 66-95`).
- **Architecture [C]:** `TrendChart` is custom SVG (`react-native-svg`) with a fixed 0–4.0 y-axis (`TrendChart.tsx:70, 92, 114, 129, 233`) and literal `#7C74F2` accent (`:50`). Screen maps all semester summaries in a `ScrollView`.
- **Limitations [C]:** Axis hardcoded 0–4 invalid for custom scales up to 5.0; in-progress/ungraded semesters silently omitted with no explanation; no per-course trend or credits trend; no empty-state benchmark or target line; no export of chart; no time-range/degree comparison.
- **UI/UX shortcomings [C]:** Chart lacks accessible textual alternative/table; labels can crowd with many semesters; fixed-height layout on narrow screens; dark/light colors not fully tokenized; no tooltip/interaction (unverified if intentional [A]); summary cards duplicate Home information.
- **Bugs [C]:** >4.0 custom scale points can plot off-chart/clipped; filtered-out semesters can make a newly created semester appear missing; no crash confirmed. `ScrollView` mapping all semesters is a scalability smell only.
- **Performance [C]:** SVG redraw per context change; all semester cards rendered eagerly in `ScrollView` rather than virtualized; fine for typical 8–12 semesters, degrades for large histories.
- **Improvements [R]:** Derive axis max from scale; show skipped semesters as gaps/labels; add accessible summary list; virtualize list if needed; tokenize colors; optional target line and tap details; test chart geometry via snapshot or pure scale functions.
- **Regression risks:** Changing chart data filtering changes visual history; axis change must preserve readability for 4.0 scales; accessibility additions must not double-announce every SVG node.

#### F3.10 PDF transcript

- **Current behavior [C]:** Home (and likely semester/share actions via `export.ts`) exports a PDF transcript using `expo-print` HTML → PDF and shares it via `Sharing.shareAsync`; backup JSON also shares via native share. `export.ts` uses `expo-file-system/legacy` and writes PDFs/backups to cache (`export.ts:3, 75, 88-124`).
- **Architecture [C]:** `shareTranscriptPdf` builds escaped HTML (`esc` for `&<>`), computes content with summary data, writes to cache, calls print and sharing. Cumulative formatting hardcodes `/4.00` (`export.ts:75`). `Share.share` used for text/backup on some paths.
- **Limitations [C]:** Transcript always prints `/4.00` regardless of active scale; no official/university-specific transcript template; no course-level detail options or signatory fields; no filename convention/dedup; generated cache files are not cleaned up (`export.ts:88-124`); uses deprecated `expo-file-system/legacy`; [A] sharing/printing may fail silently or be unavailable on some devices/emulators — error handling not fully verified.
- **UI/UX shortcomings [C]:** Single generic Export PDF action with no preview of included semesters/scale; no loading/progress state documented; no recipient/privacy reminder before sharing; errors appear unhandled or generic; filename may be opaque; print layout not verified on A4/Letter.
- **Bugs [C]:** Scale-agnostic display bug (`/4.00`); legacy API is on a deprecation path for SDK 58; temp accumulation; export action failure feedback unverified [A]. No user-data loss bug confirmed, but transcript accuracy on >4.0 scales is wrong.
- **Performance [C]:** HTML string building and PDF generation are O(transcript size); printing is native/async; only triggered on demand. Cache writes can accumulate.
- **Improvements [R]:** Generate from a typed transcript model (scale name/max, active degree, term/session, credits); use SDK 58 `expo-file-system` `File`/`Paths` APIs with explicit temp cleanup (`try/finally`); preview or confirm scope; sanitize all interpolated HTML text; name files with degree/date; add tests for HTML escaping and scale display.
- **Regression risks:** `expo-file-system/legacy` removal/migration changes file paths/permissions and share URIs; must validate on Android 10–15+ and iOS; HTML layout changes can break page breaks; do not change filename behavior for workflows users rely on, unless documented.

#### F3.11 JSON backup and restore

- **Current behavior [C]:** Settings creates a backup (`buildBackup()`) with envelope `{ app: 'PakiGPA', schemaVersion: 1, exportedAt, degrees, semesters, courses, customScales, settings }`, shares JSON via `shareBackupJson`. Restore picks a file via DocumentPicker, parses/validates with `backupPayloadSchema`, normalizes missing degree `totalCredits`/`targetCgpa` and `lastBackupAt` (`settings.tsx:86-96`), confirms with an Alert (`:60-100`), then `applyBackup()` filters orphaned semesters/courses and calls `restoreAll()` (wipe + insert in a transaction), saves settings and reloads. The full backup includes **settings** including `pakigpa.settings.v1` content.
- **Architecture [C]:** Zod schema in `validation.ts:102-158`; repositories dump/restore; write queue; settings store key `pakigpa.settings.v1`; restore normalizes legacy fields. Old backups without `totalCredits`/`targetCgpa`/`lastBackupAt` are handled (confirmed code).
- **Limitations [C]:** Does not validate cross-record integrity fully: `restoreAll` filters orphan semesters/courses but custom-scale references and duplicate degree IDs are not filtered (`AppContext.tsx:404-427`, `repositories.ts:488-529`); inserts are blind, so a backup with a PK collision/failure aborts and returns void; course `sort_order` reset to 0 (`repositories.ts:513`); restores whole database (all-or-nothing wipe) — no merge/selective restore; no backup encryption/integrity checksum; backup file may include settings from another install; no automatic pre-restore safety backup; JSON stored/shared via cache.
- **UI/UX shortcomings [C]:** No backup summary/confirmation showing counts, date, schema version; no progress/loading state during restore; failure shows no actionable error (applyBackup returns void, Settings does not display result); destructive restore warning does not quantify data loss; no “last backup” reminder beyond `lastBackupAt` field; discoverability of backup file location via system share only.
- **Bugs [C]:** Restore order loss; missing dedupe/scale-reference validation; silent failure; `applyBackup` returns void so callers can't know success (`AppContext.tsx:434-438`); `clearAllData` clears settings even if DB wipe fails (`AppContext.tsx:450-455`) impacting post-restore reset reliability; backup JSON could contain duplicate IDs and fail confusingly. **Preservation constraint:** DB filename `pakigpa.db`, tables, settings key, queue, and old-backup compatibility must remain intact.
- **Performance [C]:** Serializing/parsing whole DB is O(data); transaction insert per row; fine for thousands of courses; JSON parse of large file on JS thread may briefly block.
- **Improvements [R]:** Return structured restore results with error details; pre-validate IDs/references/custom scales and dedupe or reject with clear messages; preserve `sort_order`; create an automatic pre-restore snapshot file; add counts/date preview; keep schemaVersion 1 readable and add schemaVersion 2 only when unavoidable; optional checksum/encryption; clean temp files; never delete settings unless DB wipe succeeded.
- **Regression risks:** Highest-risk area for existing users. Any migration of backup shape must accept old backups (schemaVersion 1) and preserve IDs/settings; changing restore to merge vs replace needs explicit owner decision; stricter validation must not reject backups the previous version produced (e.g., points up to 5.0, missing optional fields).

#### F3.12 Dark/light themes

- **Current behavior [C]:** Settings offers a segmented theme choice (system/light/dark) stored in settings (`themePreference`); `useTheme()` resolves palette from centralized `src/lib/theme.ts` light/dark objects; status bar style flips with theme (`app/_layout.tsx`); iOS tab bar uses blur with theme tint.
- **Architecture [C]:** Tokens in `theme.ts`; theme preference in `pakigpa.settings.v1`; components consume `useTheme()`; some components/literals bypass tokens (charts, gradients, tab RGBA). No dynamic color/Android Material You integration; no theme animation.
- **Limitations [C]:** Hardcoded chart colors/gradients may have poor contrast in one theme; no contrast verification across all components [A]; system theme changes handled via `useColorScheme` assumption (needs device check); no high-contrast mode or AMOLED-black variant; iOS blur vs Android solid creates visual inconsistency.
- **UI/UX shortcomings [C]:** Theme selector is a compact segmented control; no live preview; no explicit “follow system” description; UI visual language is coherent but dense; ad surfaces (future) must explicitly support both themes and never look like native content.
- **Bugs [C]:** No confirmed functional theme bug in code review. Potential contrast failures are unverified [A]; `expo-status-bar` background not set (edge-to-edge) means content-bleed risks need device check [A].
- **Performance [C]:** Theme switch re-renders consumers; trivial. BlurView on iOS can be GPU-costly; unmeasured.
- **Improvements [R]:** Tokenize all literals (chart, gradients, tab bar); add contrast checks and visual snapshots for both themes; ensure edge-to-edge scrims; consider high-contrast/OLED option later; theme test matrix on real devices.
- **Regression risks:** Token changes alter brand appearance broadly; SDK 58/RN 0.88 edge-to-edge changes require status-bar/inset revalidation on Android; do not break persisted `themePreference` values.

#### F3.13 Haptic feedback

- **Current behavior [C]:** `src/lib/haptics.ts` wraps `expo-haptics`; settings switch `hapticsEnabled` persisted in settings and applied at load (`setHapticsEnabled`); actions call `hapticLight`, `hapticMedium`, `hapticSelection`, `hapticSuccess`, `hapticWarning` (e.g., semester actions, scale builder, course save, alerts).
- **Architecture [C]:** Global module flag toggled from settings; thin wrappers around Expo Haptics; no per-action preference; stored in `pakigpa.settings.v1`.
- **Limitations [C]:** Global on/off only; no platform/device capability check; Android haptics depend on device support and system settings; no haptic on some key successes/errors (inconsistent coverage); no accessibility “reduce motion/vibration” integration [A].
- **UI/UX shortcomings [C]:** Toggle is in Settings under Preferences; no description of what triggers haptics; heavy haptics could feel noisy on destructive flows (subjective [A]); no preview/test action.
- **Bugs [C]:** No confirmed crash; API usage appears guarded by enabled flag (must verify during SDK upgrade because expo-haptics API may change). [A] Haptic calls might still execute before setting loads if triggered extremely early — app gates on `ready`, so unlikely.
- **Performance [C]:** Negligible; fire-and-forget native calls.
- **Improvements [R]:** Centralize an intentional haptic map; respect system accessibility settings; add test/preview; cover with a small settings unit test; verify expo-haptics 58 API in compile/build.
- **Regression risks:** SDK upgrade may change haptics API/types; keeping the settings key/shape preserves user preference; adding more haptics can annoy users and should be conservative.

#### F3.14 Accessibility support

- **Current behavior [C]:** Many controls have `accessibilityRole`, `accessibilityLabel`, `accessibilityState`, and `accessibilityHint`; `Button` enforces `MIN_TOUCH_TARGET = 44`; tab icons have labels; grade picker exposes selection state; some custom action buttons size ≥44; legal/support links use buttons/rows.
- **Architecture [C]:** Mixed: tokenized touch targets/typography via theme, ad hoc accessibility props per screen, no central a11y primitive beyond `Button`; no automated tests; no accessibility preferences beyond haptics/theme; no ad/consent accessibility yet.
- **Limitations [C]:** No verified screen-reader pass (README itself notes device-required), no dynamic type/font-scaling audit, no focus order tests for modals, no reduced-motion support, charts lack textual alternatives, custom segmented controls/rows may not expose roles consistently, color contrast unverified, touch target exceptions unverified on compact rows (semester actions explicitly sized). No RTL/localization (Urdu) support.
- **UI/UX shortcomings [C]:** Icon-only actions rely on labels that may be missing for new ad controls; dense semester action bar; modal dismissal/escape behavior unverified; error announcements (live regions) not systematically implemented; keyboard/switch-access usability unverified.
- **Bugs [C]:** No confirmed runtime a11y crash; potential inaccessible interactive elements in custom Pressables are suspected from source review but require device audit [A]. Future ads/consent must not introduce unlabeled controls — design requirement.
- **Performance [C]:** Accessibility props negligible overhead; screen reader performance with eager ScrollView trend list unverified.
- **Improvements [R]:** Add automated a11y lint/tests (eslint-plugin-react-native-a11y or equivalent) and manual TalkBack/VoiceOver checklist; dynamic-type layouts; accessible chart summaries; focus management for modals/ads; ensure consent controls and ad close buttons meet 44×44 and labels; test with font scale 200%; document supported languages.
- **Regression risks:** Adding labels/roles can change test queries and screen-reader announcements; dynamic type can break fixed-height cards—must test layouts; future ad SDK views may not be accessible and could violate policy/store quality—require native-layer audit.

**Feature audit conclusion [C/R]:** No documented feature is entirely missing, but the P0 course-edit data-loss bug, duplicate-semester failure, restore fidelity gaps, and scale-agnostic UI across all three display features (GPA ring, trends, PDF) mean the feature set is **functionally incomplete for a trustworthy release**. The redesign in Section 12 addresses shared systemic issues (scale-awareness, state feedback, data safety, accessibility, ads separation) rather than isolated screen tweaks.

---

## 4. Existing technical debt

### 4.1 Debt register [C]

| ID | Severity | Area | Debt / evidence | Impact | Recommended resolution (Part 2) |
|---|---|---|---|---|---|
| TD-01 | **P0** | Course editor | Marks-only edit clears grade data because mode initializes to `'grade'` (`app/course/edit.tsx:45, 80-114`) | Silent academic data loss and wrong GPA | Initialize mode from course; only clear opposing fields on user-initiated mode switch; regression tests |
| TD-02 | **P1** | Duplicate semester | Reuses source course PKs (`repositories.ts:321`) | Feature always fails silently | Generate new IDs; assert insert count; surface errors |
| TD-03 | **P1** | Restore integrity | `sort_order` reset, no duplicate-degree/scale-ref filtering, blind inserts (`repositories.ts:488-529`; `AppContext.tsx:404-427`) | Corrupt/partial restores, lost ordering | Validate graph, preserve order, return detailed status, test fixtures |
| TD-04 | **P1** | Ignored write results | AppContext mutators return `void`/ignore boolean; toasts on failed writes (`AppContext.tsx:216-385`; `course/edit.tsx:111-123, 277-280`; `repositories.ts:406-416`) | False success, confusing stale UI | Propagate `Result` everywhere; rollback/reload on failure; error UX |
| TD-05 | **P1** | Scale deletion | Custom scale can be deleted while degrees reference it; silent HEC fallback (`scales.tsx:67-86`; `AppContext.tsx:130-134`; `repositories.ts:456-465`) | Undisclosed GPA change | Reference check or reassignment flow; impact preview |
| TD-06 | **P1** | Wipe atomicity | `clearAllData` clears settings even when DB wipe fails (`AppContext.tsx:450-455`) | Inconsistent state | Gate settings clear on DB success; transactional UX |
| TD-07 | **P1** | Onboarding/legal gate | Skip path marks `legalAcknowledged` without acknowledgment (`onboarding.tsx:41-49, 273-286`; `AppContext.tsx:162-191`) | Legal/consent compliance gap | Require explicit acknowledgment before completing onboarding or ads |
| TD-08 | **P1** | Release gate | `npm run audit` fails on unused `expo-linking`; `npm run verify` red; CI Node 20 unsupported by SDK 58; last EAS production build errored in install phase (`build1_meta.json`) | Cannot reliably build/release | Remove/fix dep usage, update Node CI, diagnose EAS build; green gate before SDK bump |
| TD-09 | **P1** | Scale-agnostic UI/math | `GpaRing` `/4` (`GpaRing.tsx:37, 65`), `TrendChart` fixed 0–4 (`TrendChart.tsx`), PDF `/4.00` (`export.ts:75`), planner target bounds/duplicated formula (`planner.tsx:93-107`), calculator planned max 4 for custom up-to-5 scales (`calculator.ts:175, 187-205`) | Wrong display/feasibility for custom scales | Thread `maxPoints`/scale through all displays and planner; tests |
| TD-10 | **P1** | Privacy/legal mismatch | Multiple “no ads/no tracking/no third-party data/100% offline” claims in legal, onboarding, Settings, README, store listing (`documents.ts:94-130`; `onboarding.tsx:87`; `settings.tsx:130, 329`; `README.md:5-7, 124`; `STORE_LISTING.md:14`) | Play policy/consumer deception risk with ads | Rewrite all surfaces (Section 11) before ads release |
| TD-11 | **P2** | Custom scale data validation | `mapCustomScale` only checks array, not Zod (`repositories.ts:85-103`); builder lacks band coverage/overlap checks | Malformed scales can produce wrong/unstable GPA | Validate on read/write; migration/repair strategy; tests |
| TD-12 | **P2** | Unresolved courses invisible | `computeSemesterSummary` drops `unresolvedCount`; UI shows no exclusion warning (`calculator.ts:110-129`) | Students may trust incomplete GPA | Expose counts and warnings in summary + editors |
| TD-13 | **P2** | Settings side effects | `saveSettings` called inside React state updater (`AppContext.tsx:107, 113-123`) | Double side effects in Strict Mode/dev; harder testing | Move persistence to effect/async action outside updater |
| TD-14 | **P2** | Import/export deprecation | `expo-file-system/legacy` (`export.ts:3`); cache files never cleaned (`export.ts:88-124`); no preview/restore status | SDK 58 migration blocker and privacy/storage hygiene | Migrate to new FS API with finally-cleanup; share-flow tests |
| TD-15 | **P2** | Dead/duplicated code | `src/lib/advanced.ts` unused, `calculatorHelpers.ts` near-duplicate, `Skeleton` unused, duplicate parsers (`course/edit.tsx:295-301`), planner duplicates formula | Confusion, drift, coverage gaps | Remove or consolidate under tests; enforce single validation path |
| TD-16 | **P2** | Test coverage | Only 2 unit suites / 35 tests (calculator + validation); no DB/migration/backup/UI/a11y/native tests | Regressions in critical paths unguarded | Add DB fixture tests, repository tests, restore compatibility, UI/a11y smoke, adapter contract tests |
| TD-17 | **P2** | Documentation drift | README claims 34 tests (actual 35), `react-native-chart-kit` not installed (`README.md:32`), course reorder not implemented (`README.md:13`), “no ads” claims (`README.md:124`; `STORE_LISTING.md:14`) | Misleads contributors/users/store reviewers | Rewrite docs and listing during ads/privacy work; add doc check if practical |
| TD-18 | **P2** | UI state coverage | No loading states for DB writes, inconsistent empty/error states, no undo on deletes, no bulk actions, no course reorder | Poor perceived reliability and recovery | Component state spec + redesign blueprint Section 12 |
| TD-19 | **P2** | Build/config hygiene | Legacy top-level `expo.splash`, obsolete `edgeToEdgeEnabled` (SDK 55 removes), no splash plugin, no typecheck in CI? (CI runs `tsc --noEmit`, `npm run audit` not run) | SDK upgrade friction; missed audit failures | Migrate splash config/plugin; update CI to run full verify; remove obsolete fields |
| TD-20 | **P3** | Accessibility/localization | No automated a11y tests, unverified screen reader/dynamic type, no RTL/Urdu, charts lack text alternative | Excludes users; quality risk | A11y test harness + manual pass; plan localization later |
| TD-21 | **P3** | Code organization | `scale-builder.tsx` large form screen with module-level row sequence; many screens contain inline styles/data logic | Maintainability | Extract hooks/selectors; split form rows; unit test pure helpers |
| TD-22 | **P3** | Repo hygiene | `build1_log.gz` corrupt, `log_url.txt` contains expired signed URL, build artifacts committed; not a git repo in workspace (assumption affects change tracking) | Confusing artifacts, accidental secret-ish URL exposure | Move build artifacts out of repo; document build evidence externally |

### 4.2 Structural technical-debt themes [C/R]

1. **Optimistic UI without authoritative results.** The write queue returns booleans, but the boundary between repository and UI is not typed as a result. Part 2 should establish a `MutationResult` contract used by every mutation and toast. This is cheap now and prevents a whole class of “success even though failed” bugs.
2. **Full-snapshot reload as the only consistency mechanism.** Simple and reliable for a small local app, but every mutation re-reads all four tables. Before cursor pagination/performance work, add selector-level derivations and stable active-degree indexes; do not rewrite persistence while fixing bugs.
3. **Duplicated business rules in UI.** Calculation, validation and bounds are reimplemented in planner/course editor/charts/PDF. Centralize with pure, tested helpers (calculator, validation, scale metadata).
4. **Configuration and documentation drift.** The app promises “no ads/100% offline” while planning ads; README describes dependencies/features that do not exist. These are not cosmetic: they affect App Store/Play review and user trust. Treat docs as release artifacts with an owner and review gate.
5. **Release pipeline not re-verified.** The only recorded production EAS build failed during dependency install, the log is corrupt, and CI pins an SDK-incompatible Node version. A green reproducible build is prerequisite evidence for the whole migration plan.

---

## 5. Database preservation assessment

### 5.1 Preservation contract (non-negotiable) [C/R]

The following invariants are treated as hard requirements for every part of the upgrade. They were verified in the current source and must be proven by automated tests in Part 2 **before** any schema-touching change, restore change, or Expo upgrade:

| Invariant | Current verified state | Preservation requirement |
|---|---|---|
| Database filename | `pakigpa.db` (`src/lib/database.ts:8`) | Never rename or replace the file path; existing installs must open the same file |
| Tables | `degrees`, `semesters`, `courses`, `custom_scales` (`database.ts:19-56`) | Preserve table names and existing columns; only additive, idempotent migrations |
| Existing columns | Degrees: `id, name, scale_id, created_at` + v2 `total_credits, target_cgpa`; Semesters: `id, degree_id, name, term, sort_order, created_at`; Courses: `id, semester_id, name, credit_hours, grade_letter, marks_pct, sort_order, created_at`; Custom scales: `id, name, university, kind, grades_json, note, created_at` | No destructive type changes, column drops/renames, or table rebuilds without explicit owner sign-off and verified migration |
| Foreign keys | `PRAGMA foreign_keys = ON` each open; semesters → degrees and courses → semesters `ON DELETE CASCADE`; indexes `idx_semesters_degree(degree_id, sort_order)`, `idx_courses_semester(semester_id, sort_order)` | Keep FK enforcement and indexes; never open a second connection with FKs off; verify cascade behavior in tests |
| Schema versioning | `PRAGMA user_version` with migrations v1/v2, each in `withTransactionSync`; v2 idempotently adds missing `total_credits`/`target_cgpa` (`database.ts:63-88`) | Add v3+ only as new idempotent entries appended to the migration list; never edit shipped v1/v2 SQL; run in a transaction; set `user_version` atomically |
| Settings blob | AsyncStorage key `pakigpa.settings.v1` (`settingsStore.ts:11`) | Keep key and existing JSON fields (`themePreference`, `hapticsEnabled`, `onboardingDone`, `legalAcknowledged`, `activeDegreeId`, `lastBackupAt`); add new fields as optional with defaults; never wipe on parse errors silently without backup |
| Write queue | Single serialized promise chain (`writeQueue.ts:19-34`) | Keep single-writer discipline for SQLite; any ad/data feature must not write concurrently outside queue unless read-only; improve result propagation without removing serialization |
| Backup compatibility | `schemaVersion: 1`, envelope `{app:'PakiGPA', schemaVersion:1, exportedAt, degrees, semesters, courses, customScales, settings}`; old backups missing `totalCredits`/`targetCgpa`/`lastBackupAt` normalized (`settings.tsx:86-96`) | v1 backups must remain importable with correct defaults; no silent data loss; any v2 schema must keep reading v1 and be documented |
| Backup scope | Includes all four tables plus settings | Preserve export of all user data; no telemetry/ad IDs in backups |
| App identity | `com.hamzapowerplayer.pakigpa`, EAS project `0c76f049-ec12-4c13-a250-b35585f5b1f5` | Must remain unchanged so Play/EAS and installed-app upgrades keep identity |

### 5.2 Current migration and data-flow mechanics [C]

- `getDb()` lazily calls `SQLite.openDatabaseSync('pakigpa.db')` and runs `migrate()` once per process. `migrate()` first runs `PRAGMA foreign_keys = ON`, reads `PRAGMA user_version`, then for each `version > current` executes `withTransactionSync(() => { migration.up(db); PRAGMA user_version = version; })` (`database.ts:78-99`). `closeDbForTests()` exists (`:102-107`).
- Migration v1 creates all four tables and two indexes. Migration v2 checks `PRAGMA table_info(degrees)` and conditionally executes `ALTER TABLE degrees ADD COLUMN total_credits REAL` and `… target_cgpa REAL` (`database.ts:63-74`). Idempotency and transactionality are correct for this migration.
- No `PRAGMA journal_mode=WAL`, `PRAGMA integrity_check`, `PRAGMA user_version` downgrade guard, migration test, or automatic pre-migration backup exists. [A] Whether `expo-sqlite` default journal mode is acceptable for this single-connection app needs confirmation during SDK 58 spike; WAL may matter when ads/native modules or future background tasks overlap.
- Data writes: `repositories.ts` uses `getDb().runSync/getAllSync/getFirstSync` wrapped by `writeQueue.run`, which returns `boolean`. Most multi-step deletes use `withTransactionSync`. `AppContext.reload()` re-reads everything after mutations (`AppContext.tsx:85-90`).
- Restore: `restoreAll()` performs wipe + insert inside one `withTransactionSync`, but writes `courses` with `sort_order` reset to `0` (`repositories.ts:513`) and inserts rows from the backup without pre-validating graph consistency. `applyBackup()` filters semesters/courses with missing parents (`AppContext.tsx:404-427`) but not degree duplicates or custom-scale references; it returns `void`, so failures are invisible.
- Old backup compatibility verified in code: restore fills `totalCredits: d.totalCredits ?? null`, `targetCgpa: d.targetCgpa ?? null` and `lastBackupAt: payload.settings.lastBackupAt ?? null` (`settings.tsx:86-96`). The Zod schema permits these optional/legacy shapes as observed during source review. [A] No actual legacy backup fixture exists in the repo; compatibility is inferred from code and must be pinned by fixtures in Part 2.

### 5.3 Preservation risks and required mitigations [C/R]

| Risk | Severity | Trigger | Required mitigation / test |
|---|---|---|---|
| **R-DB-01** Schema drift from editing old migrations | **P0** | Developer edits v1/v2 SQL instead of appending v3; fresh installs and upgrades diverge | Freeze v1/v2 code; append migrations; integration test opening a v1-only DB file, then running v2/v3, asserting row data and `user_version` |
| **R-DB-02** Migration failure leaves partial state | **P0** | A v3 operation fails mid-way or uses `execAsync` outside transaction | One `withTransactionSync` per migration including `PRAGMA user_version`; test rollback on failure; pre-migration safety copy for high-risk migrations |
| **R-DB-03** Foreign keys disabled on any connection | **P1** | New native module/ads DB access opens SQLite directly; typo in pragma | Keep `foreign_keys = ON` in `getDb()`; forbid other SQLite handles; test cascades after delete degree/semester |
| **R-DB-04** Restore corrupts order/data | **P1** | Blind inserts, `sort_order=0`, duplicate IDs, orphan scale refs | Preserve `sort_order`; validate whole graph before destructive wipe; reject with list of errors or repair deterministically; test round-trip equality |
| **R-DB-05** Old backup rejected by tightened validation | **P1** | New stricter schema made mandatory; legacy optional fields rejected | Keep v1 schema acceptance; fixture tests for missing `totalCredits`/`targetCgpa`/`lastBackupAt`, missing settings fields, and old 4.0-only data |
| **R-DB-06** Settings key/format break | **P1** | Renaming `pakigpa.settings.v1` or requiring new fields without defaults | Keep key; Zod `.default()` for new fields; migration of stored JSON; test corrupt JSON fallback behavior (do not silently destroy backup copy) |
| **R-DB-07** Backup includes incompatible settings when moving devices | **P2** | Restoring backup settings like `activeDegreeId` or future ad-consent state into different install | Normalize/validate active IDs; never restore ad-consent/AD_ID as granted; decide whether settings (theme/haptics) should be restored or separately merged |
| **R-DB-08** Transaction blocked by long sync work | **P2** | Restore of large DB on JS thread; ads initialization on UI thread | Measure restore time; keep writes off render path; no ad SDK calls inside DB transactions |
| **R-DB-09** Uninstall/backup expectations | **P2** | Users expect local-only DB persisted across reinstall; Android auto-backup behavior unverified | Verify `allowBackup`/data-extraction defaults for SDK 58/Android; document backup/restore as supported migration path; avoid claiming cloud sync |
| **R-DB-10** Test pollution touches real DB | **P2** | New DB tests open `pakigpa.db` | Add test-only DB name/factory or in-memory mode via `closeDbForTests()`; never run tests against user DB file; keep test hook semantics |
| **R-DB-11** Custom scale JSON schema drift | **P2** | Existing `grades_json` lacks new fields or holds unusual values | Version tolerant reader + Zod validation; preserve raw JSON when round-tripping backups; do not reject legacy values within original limits |
| **R-DB-12** Future ad SDK storage cross-contamination | **P3** | Ad SDK creates its own DB/SharedPreferences; operators assume `pakigpa.db` holds all data | Document separation; exclude ad/consent? (consent needed in app storage) from backup unless deliberately designed; Data Safety reflects SDK storage |

### 5.4 Required Part 2 DB verification suite [R]

Before modifying schema or restore code, create fixture-based tests (using an isolated DB, not the user file):

1. **Fresh install v0 → latest:** assert all tables/columns/indexes, FK pragma, `user_version`, default values.
2. **v1 fixture → latest:** populate at least two degrees, semesters, courses (including marks-only, letter-only, both, neither), custom scale; open/migrate; assert every row/column/order unchanged and missing v2 columns default `NULL`; assert `user_version` increments.
3. **Idempotent v2 repeated:** run migration twice; no duplicate-column error; `user_version` stable.
4. **Downgrade/unknown future version:** simulate `user_version` greater than code knows; assert safe refusal/read-only behavior rather than corruption (recommended guard to add).
5. **FK cascades:** delete semester removes courses; delete degree removes semesters/courses; deleting degree does not delete custom scale (current design); test with FKs ON.
6. **Backup round-trip:** export → restore into empty DB → deep-equal data including `sort_order`, IDs, timestamps, `grades_json`, settings normalization; verify `lastBackupAt` behavior.
7. **Legacy backup import:** schemaVersion 1 fixtures missing v2 fields; assert defaults and successful restore.
8. **Malformed backup matrix:** missing table fields, invalid credits, duplicate degree IDs, orphan semesters/courses, unknown `scale_id`, invalid `grades_json`, oversized arrays — assert explicit failure or documented repair, never partial wipe.
9. **Write failure propagation:** simulate queue/task failure; assert UI receives failure result and no success toast; settings wipe atomicity.
10. **Concurrent queue ordering:** fire multiple mutations/restores; assert FIFO execution and consistent final state.

### 5.5 Verdict [C]

**Database schema and migration design are preservable without destructive migration.** The filename, tables, columns, foreign-key chain, versioned migration mechanism, settings blob shape and v1 backup envelope can all be retained. The upgrade risk is concentrated in **application-level integrity** (restore validation, order preservation, duplicate IDs, silent failures) and **process controls** (absence of migration tests and pre-migration backups), not in the table layout. No schema change is required for the Expo SDK 58 upgrade or the Unity Ads integration; if ads/consent needs persistence, use new, separate storage (e.g., AsyncStorage key or new table in a later explicit v3) and do not alter existing user-data tables.

---

## 6. Expo SDK 58 migration plan

### 6.1 Why an incremental path is mandatory [C]

- Current project: Expo SDK 54 (`expo ~54.0.34`, RN `0.81.5`, React `19.1.0`, Router `~6.0.23`, expo-sqlite `~16.0.10`, expo-file-system `~19.0.24`).
- Target: Expo SDK 58 stable — `expo@58.1.5`, `react-native@0.88.2`, `react@19.3.0`, Node `22.13+ / 24.3+ / 26+`, Kotlin `2.2`, AGP `9.2.1` (SDK-managed), Hermes v1, Expo Modules 2.0, `expo-file-system` v58 API, `expo-sqlite` v58 (libSQL removed), Strict TypeScript API, Android R8 on by default, mandatory New Architecture and edge-to-edge, Expo Router v58 declared screens/`unstable_settings.anchor`/async `renderRouter`.
- SDK 55 removes Legacy Architecture and changes package versioning to major-aligned versions (55.x+); every SDK step bundles different native/api-version levels (SDK 55 → RN 0.83/0.84 line, SDK 56 → RN 0.85/React 19.2/Hermes v1 default, SDK 57 → RN 0.87/React 19.3 line, SDK 58 → RN 0.88.2/React 19.3.0). Skipping intermediate SDKs means jumping multiple native/API change sets, config-schema removals and package major versions at once with no bisect point.
- `npx expo install --fix` is authoritative for SDK-aligned pins. npm `latest` is already newer for several libraries than SDK 58's bundled pins (see Section 7); do not install `@latest` blindly. `expo` SDK 59 is `next` (e.g., `59.0.7`) and is **out of scope without owner approval**.
- Historical EAS production build failure in the install-dependencies phase (Section 2.2) must be resolved as part of the first verified baseline; otherwise every SDK step is blocked at the same place.

### 6.2 Prerequisites to complete on SDK 54 before the first bump [R/C]

| Step | Action | Exit criterion |
|---|---|---|
| 0.1 | Freeze and record current state (report file hashes, lockfile checksum, config); create `docs/upgrade` evidence log (already started with this report) | Baseline manifest recorded |
| 0.2 | Diagnose failed EAS Android build: verify lockfile/npm ci compatibility (Node version, package manager, EAS CLI version, `eas.json` env, install logs) using non-destructive analysis; [A] exact root cause requires EAS build/log access | A preview/internal Android build from SDK 54 succeeds or root cause documented with remediation |
| 0.3 | Make release gate green: remove/fix unused `expo-linking` (first verify whether `expo-router` autolinking/peer requirements need it; if needed, import/configure deliberately or exclude in audit with rationale), ensure `npm run verify` passes | `npm run audit`, `typecheck`, tests all pass; `expo-doctor` 18/18 |
| 0.4 | Fix P0 course-edit bug + P1 duplicate/restore/write-result/scale-delete/wipe/onboarding bugs **before** migration so regressions are distinguishable from migration changes; add DB/restore tests (Section 5.4) | Tests added and passing on SDK 54 |
| 0.5 | Update CI Node to a version supported by SDK 54 and 58 (Node 22 LTS line meets both; verify exact minimum in SDK 58 docs: Node 22.13+) and run `npm run verify` in CI | CI green |
| 0.6 | Decide owner items that change release scope: ads release timing, privacy/legal sign-off process, audience policy, Play data safety ownership (Section 18) | Decisions recorded; ads code still disabled in this phase |
| 0.7 | Optionally make a maintenance release from SDK 54 with bug fixes only (owner decision D-07) to validate pipeline and give users a safe baseline | Preview build validated; production release only on owner approval |

### 6.3 Step-by-step SDK ladder [R/C]

General per-step procedure (run from a clean branch/worktree in Part 2; no commits in Part 1):

1. Update `expo` to the target SDK exact/`~` range using `npx expo install expo@<range>` / follow upgrade guide, then `npx expo install --fix` to align all Expo-managed packages; do not manually force npm latest.
2. Run `npx expo-doctor` and `npx expo install --check`.
3. Typecheck (`npm run typecheck`) and tests (`npx jest --ci`); fix API/type breakages step-by-step; keep fixes minimal per SDK.
4. Run `npx expo prebuild --clean` (or `expo prebuild` in a scratch workspace) to inspect generated native config; confirm plugins (`expo-router`, `expo-sqlite`) apply; do not commit generated native dirs unless project intentionally switches (assumption: managed workflow; confirm with owner).
5. Build a **preview/internal** Android build (`eas build --profile preview --platform android` or local Gradle if toolchain available), install on emulator + physical device; run smoke script (onboarding, create degree/semester/course in marks and grade modes, duplicate/copy, planner, trends, PDF export, backup/restore old fixture, theme/haptics).
6. Run DB fixture/open test on device (existing SDK 54 DB file preserved across update — see 6.4 for how to simulate); verify `user_version`, tables and data unchanged.
7. Performance sanity: cold start, navigate tabs, scroll, PDF export time; record numbers in the upgrade evidence log; compare against previous step (no rigorous thresholds until baseline exists; flag gross regressions).
8. Only then proceed to next SDK. Do not bundle Unity Ads native module until the SDK 58 base is proven, except a separate isolated spike branch (Section 8/9).

#### SDK 54 → 55 [C/R]

- **Native/runtime changes:** New Architecture only (Legacy Architecture removed) — project already has no `newArchEnabled:false`, so confirm `expo-doctor`/prebuild shows New Arch; package versions aligned to 55.x; Android edge-to-edge mandatory and `android.edgeToEdgeEnabled` no longer valid (remove it from `app.json`); status-bar color/translucent props deprecated (current code only sets `style`, so low risk); `expo-file-system` `File` API becomes primary, legacy import exists but deprecated; expo-sqlite changes; Router updates.
- **Project edits likely:** bump deps via `expo install --fix`; remove `edgeToEdgeEnabled`; move legacy top-level `expo.splash` to `expo-splash-screen` plugin config (may be required earlier by schema; validate with prebuild); resolve type errors from Strict TypeScript API if newly surfaced.
- **Verification gates:** compile preview Android build; run smoke + DB fixture; verify edge-to-edge insets on Android gesture nav 3-button and gesture nav; check splash/font gating; verify no legacy-arch warnings; tests green; `expo-doctor` clean.
- **Rollback:** revert the step branch; SDK 55 upgrade may bump Android compile/target SDK in generated config — confirm Play target requirement timing (do not submit during migration unless owner approves).

#### SDK 55 → 56 [C/R]

- **Native/runtime changes:** RN 0.85/React 19.2 line; Hermes v1 default; `@expo/vector-icons` removed from `expo` package dependency (project uses `lucide-react-native` + `@expo/vector-icons`? — [A] verify whether `@expo/vector-icons` is imported; dependency list did not show it as direct, so likely no action; confirm import scan); `expo-file-system` async copy/move changes; TypeScript 6; iOS min 16.4 (Android focus; iOS EAS config must still compile if iOS supported).
- **Project edits likely:** bump deps; fix TypeScript 6 errors in `tsconfig`/types; ensure any FS calls use new API (PDF/backup export uses legacy — plan migration in this step or defer with tracked deprecation if legacy still compiles; safer to migrate by SDK 58).
- **Verification gates:** same full gate; specifically test file export/import (PDF, JSON backup share/read), fonts/assets, Hermes v1 release build, startup/memory sanity (known Hermes/worklets regressions reported in this era — check RN/reanimated compatibility matrix; if worklets mismatch causes crashes, align via `expo install --fix`).
- **Rollback:** revert branch.

#### SDK 56 → 57 [C/R]

- **Native/runtime changes:** RN 0.87/React 19.3 line; Router/Expo module updates; package major versions 57.x; note known Hermes/worklets memory/startup regressions reported in SDK 55–57 era, fixed in `expo@57.0.17+` per changelog research — pin at least that or latest SDK 57 patch via `expo install`.
- **Project edits likely:** dependency alignment; Router API deprecations; React 19.3 type adjustments.
- **Verification gates:** full gate + worklets/reanimated smoke (though app's animations are limited: splash, modal transitions, haptics — verify no worklets-specific crash), tab/stack navigation, PDF, picker. Confirm `expo@57.0.17+`.
- **Rollback:** revert branch.

#### SDK 57 → 58 (target) [C/R]

- **Native/runtime changes:** Expo SDK 58 stable (`58.1.5`), RN `0.88.2`, React `19.3.0`, Node `22.13+/24.3+/26+`; AGP 9-compatible; Kotlin 2.2; Expo Modules 2.0 (annotation-based modules) affecting any custom native module you write for Unity Ads; `expo-file-system` new API (`File.write()` async, `File.digest()`, etc.); Strict TypeScript API (deep RN imports error; refs instance types; temporary `customConditions` `"react-native-legacy-deep-imports"` opt-out only until RN 0.89 — do not rely on it long-term); Android R8 default with `proguard-android-optimize.txt`; splash config; Router v58 changes (declared screens; `initialRouteName` → `unstable_settings.anchor`; async `renderRouter` for tests; server output/web async route defaults irrelevant for native-only but tests affected).
- **Project edits likely:** all aligned deps from matrix (Section 7); remove any obsolete config; migrate `expo-file-system/legacy` usages in `src/lib/export.ts` (`File`, `Paths`, cleanup) because legacy is deprecated and could be removed in future; update Jest/expo-router test imports if present (currently no Router tests); validate R8 release build (keep rules; Unity Ads 4.20+ ships consumer keep rules but test minified build).
- **Verification gates:** full gate including **release-mode (R8) Android build**, not just debug; cold start and DB-open test from real SDK 54 DB; PDF/share/restore on Android 10–15 (and latest available); edge-to-edge; dynamic type; `expo-doctor`; `npm run verify`; performance baseline. Only after this passes should Unity Ads spike be merged into the main upgrade branch.
- **Rollback:** revert branch to SDK 57 if blocked; do not attempt to skip back and forth across native versions in one branch without clean branches.

### 6.4 Data-preservation verification across SDK upgrades [R]

Expo/React Native upgrades do not intentionally change app SQLite or AsyncStorage data, but verification is mandatory:

- **Simulated update test:** install current SDK 54 preview build, create representative data (2 degrees, custom scale used by one degree, semesters with mixed course modes, marks-only course, reordered semesters, settings theme/haptics, v1 legacy backup file on device storage). Install the next SDK build **as an update** (same package/versionCode greater) over it; open app; assert data appears and DB file is unchanged (`user_version`, row counts, order). Android `adb` can be used to pull/inspect the DB on debuggable builds (never on production user data).
- **Backup fallback test:** old backup exported by SDK 54 imports correctly on SDK 55–58 builds; new backup imports back into SDK 54 fixture validator (if format unchanged).
- **No data-affecting changes in migration steps:** if a step appears to require a DB migration, stop and treat separately with owner sign-off; SDK upgrade should not.
- **Keep test fixtures in repo (non-user fake data only):** check in minimal SQLite fixtures/backups for v1-only DB and legacy backup JSON, plus scripts/tests that open copies, never the real DB.

### 6.5 SDK 58 migration risks [C/R]

| Risk | Severity | Mitigation |
|---|---|---|
| Legacy Architecture removal breaks a transitive library | **P1** | Audit deps for New Arch support before/at SDK 55; all listed direct deps are modern; run prebuild + device smoke each step |
| Kotlin 2.2 / AGP 9 / R8 vs Unity Ads 4.22.0 (later stage) | **P1** | Separate spike after SDK 58 base; test minified release build; keep ads module isolatable so base app can ship without it |
| `expo-file-system/legacy` removed or behavior changed | **P1** | Migrate `export.ts` in SDK 56–58 window to new API; add export/restore/share tests |
| Strict TypeScript API breaking deep imports/refs | **P2** | Fix imports/types at each step; avoid long-lived legacy opt-out |
| Router API changes (`initialRouteName`, header/safe area) | **P2** | Project uses explicit Stack props and `unstable_settings` not currently present; prebuild/render-test onboarding redirect and tabs; add Router smoke tests |
| New Architecture/edge-to-edge visual regressions | **P2** | Device matrix incl. Android gesture/3-button nav, notch/cutout, keyboard/safe area, modal sheets |
| Hermes v1 / worklets startup or memory regressions | **P2** | Pin patched SDK releases (57.0.17+), measure cold start/scroll, align worklets with reanimated via expo install |
| EAS install-phase failure recurs | **P2** | Fix baseline first; keep lockfile consistent; use supported Node/npm on EAS; inspect logs; ensure no peer conflicts |
| iOS collateral breakage (if kept) | **P3** | iOS min 16.4 at SDK 56; verify simulator build/EAS iOS if owner still ships iOS, though ads scope is Android-only |
| Scope creep into SDK 59 beta | **P2** | Explicit owner gate; do not upgrade `expo@next`; Section 18 decision D-01 |

### 6.6 SDK 59 policy [C/R]

At audit time, npm `expo@latest` = `58.1.5` and `expo@next` = `59.0.7` (pre-release). **No SDK 59 beta or preview is authorized.** The project targets SDK 58 stable. Any later move to SDK 59 requires a new owner decision, separate audit/plan and another incremental migration; do not include `next` tags or beta packages in Part 2.

---

## 7. Dependency compatibility matrix

### 7.1 Method and caveat [C]

Values below were checked against npm registry metadata and the Expo SDK 58 template on 31 December 2026. **SDK-bundled expected versions** are the target; `npx expo install --fix` in Part 2 is authoritative and may choose a different patch within the SDK's supported range. npm `latest` can be ahead of SDK 58's supported set (for example `react-native-reanimated@4.9.0`, `react-native-worklets@0.15.0`, `react-native-gesture-handler@3.5.2`, `react-native-svg@15.16.2`, `@react-native-async-storage/async-storage@3.2.1`, `typescript@7.1.2` at audit time). Do **not** apply npm latest directly; let Expo align.

### 7.2 Runtime dependencies

| Package | Current (SDK 54) | SDK 58 target / expected | Notes / compatibility risks [C unless marked A] |
|---|---|---|---|
| `expo` | `~54.0.34` | `~58.1.5` (58.1.5) | Core; Node 22.13+/24.3+/26+, AGP 9 compatible, Kotlin 2.2, Hermes v1, New Arch only |
| `react` | `19.1.0` | `19.3.0` | Template pin; align `react-dom` only if web added (none now) |
| `react-native` | `0.81.5` | `0.88.2` | Template pin; R8 default Android; Strict TS API |
| `expo-router` | `~6.0.23` | `~58.1.2` | Major aligned with SDK from 55+; declared screens, `unstable_settings.anchor`, async `renderRouter`; check `expo-linking`/`react-native-screens` peers |
| `expo-sqlite` | `~16.0.10` | `~58.0.20` | libSQL removed in SDK 58 line; current code uses sync on-device DB (`openDatabaseSync`), not libSQL; verify API signatures unchanged; DB preservation tests critical |
| `expo-file-system` | `~19.0.24` | `~58.0.18` | New `File`/`Paths` API first-class; project imports `expo-file-system/legacy` in `src/lib/export.ts:3` → must migrate; async `File.write()` and cleanup |
| `expo-print` | `~15.0.8` | `~58.0.9` | PDF generation; verify HTML print output/API |
| `expo-sharing` | `~14.0.8` | `~58.0.25` | Share PDF/JSON URI; verify new FS URIs accepted |
| `expo-document-picker` | `~14.0.8` | `~58.0.5` | Backup restore file pick; verify result URI handling with new FS API |
| `expo-haptics` | `~15.0.8` | `~58.0.8` | Verify API; haptics settings preserved |
| `expo-blur` | `~15.0.8` | `~58.0.7` | iOS tab bar only; ensure Android behavior unchanged |
| `expo-constants` | `~18.0.11` | `~58.0.16` | Check usages (app config/version) |
| `expo-font` | `~14.0.10` | `~58.0.12` | Font loading via `useAppFonts`; verify splash gating |
| `expo-linear-gradient` | `~15.0.8` | `~58.0.4` | Home hero background |
| `expo-linking` | `~8.0.12` (**unused by app code**) | `~58.0.18` | `npm run audit` fails on unused direct dep. Options: remove direct dependency if router provides transitively / stop direct import audit; or deliberately configure/use deep linking and document. Verify `expo-router` peer requirements before removing |
| `expo-splash-screen` | `~31.0.12` | `~58.0.16` | Move from legacy top-level `expo.splash` config to plugin config; verify `preventAutoHideAsync` |
| `expo-status-bar` | `~3.0.9` | `~58.0.6` | Edge-to-edge status bar styling; only `style` prop used |
| `@react-native-async-storage/async-storage` | `2.2.0` | SDK 58 compatible (likely 2.x; `expo install --fix`; npm latest 3.2.1 is ahead) | Settings persistence key must stay `pakigpa.settings.v1`; check v3 breaking changes not needed |
| `react-native-gesture-handler` | `~2.28.0` | SDK 58 bundled (npm latest 3.5.2 ahead) | Required by Router/navigation; ensure `GestureHandlerRootView` if needed (current app doesn't add it explicitly — [A] verify SDK 58 Router requirements) |
| `react-native-reanimated` | `~4.1.1` | `4.7.1` (peer RN `0.86–0.88`) | Requires `react-native-worklets` 0.13.x per registry metadata; align pair via `expo install --fix`; note known worklets/Hermes issues in earlier SDKs fixed by patched releases |
| `react-native-worklets` | `0.5.1` | `0.13.x` (paired with reanimated 4.7.1) | Exact alignment with reanimated crucial; babel plugin `react-native-worklets/plugin` stays in `babel.config.js` (verify config unchanged for SDK 58) |
| `react-native-safe-area-context` | `~5.6.0` | `~5.11.1` | Edge-to-edge/safe-area behavior; test insets |
| `react-native-screens` | `~4.16.0` | `~4.31.0` | Router native stack; verify version synchronized with Router |
| `react-native-svg` | `15.12.1` | SDK 58 bundled (npm latest 15.16.2 ahead) | Used by `TrendChart`; verify prop typings with React 19.3 |
| `lucide-react-native` | `1.35.0` | Compatible latest via expo/npm check | Icon-only library, peer `react-native-svg`; verify peer range with RN 0.88/React 19.3 |
| `react-native-markdown-display` | `7.0.2` | Verify compatibility; possibly unused/needs peer checks | Used? [A] Audit import scan should confirm; if unused consider removal; if using markdown for legal docs verify render under React 19.3 |
| `zod` | `^3.25.76` | Keep 3.x unless deliberate Zod 4 migration | Central validation and backup schema; do not combine with SDK migration; test schemas |
| `@expo-google-fonts/inter` | `^0.4.2` | Keep / align via expo install | Font asset loading |

### 7.3 Dev / tooling dependencies

| Package | Current | SDK 58 target / expected | Notes |
|---|---|---|---|
| `jest-expo` | `~54.0.1` | `~58.0.18` | Must match `expo`; update Jest config if preset changes; Router async `renderRouter` if Router tests added |
| `jest` | `^29.7.0` | Keep compatible with `jest-expo` (verify peer; `expo install --fix` may pin) | Existing tests plain TS; add DB tests with mocks/native module test utils carefully |
| `@types/jest`, `@types/react` | `^29.5.14`, `~19.1.10` | align via `expo install --fix` | React 19.3 types may surface breaking type changes |
| `typescript` | `~5.9.2` | SDK 56+ moved to TypeScript 6; SDK 58 template pin to be confirmed via `expo install --fix` | Do not blindly take npm latest TS 7.1.2; strict TypeScript API + tsconfig changes; verify `noUncheckedIndexedAccess` etc. |
| `@expo/cli` | `54.0.23` | Comes with `expo@58` / remove explicit if redundant | Alignment with SDK |
| `babel-preset-expo`, `@babel/core` | `~54.0.12`, `^7.25.2` | align via `expo install --fix` | Worklets plugin remains |
| `@expo/ngrok` | `^4.1.3` | keep or remove if unused | Tunnels for dev; security/hygiene review |
| `puppeteer-core` | `^25.9.0` | verify usage; remove if unused/CI-only | Heavy dev dep; not relevant to native runtime |
| **New for Unity ads (later)** | — | `com.unity3d.ads:unity-ads:4.22.0` (Android Maven) via local Expo Module config plugin | Not installed in Part 1; AGP 9/Kotlin 2.2/R8 spike required; minSdk 19+/compileSdk 33+ per docs |

### 7.4 Compatibility conclusions [C/A/R]

- **No dependency requires React Native below 0.88 for the target set**, except the Unity Ads Kotlin-toolchain question, which is a separate spike (Section 8). The React Native/React/Expo trio from the SDK 58 template is internally consistent.
- **Highest-risk package pair:** `react-native-reanimated` + `react-native-worklets` (4.7.1 + 0.13.x expected). An incorrect pair causes native/JSI crashes or startup failure; always align via `expo install --fix` and test release builds. A secondary risk is `react-native-gesture-handler` major version drift if npm latest is used.
- **`expo-file-system/legacy`** is a confirmed code-level incompatibility with SDK 58's preferred API and a future removal risk; handled in the migration plan.
- **`expo-sqlite` libSQL removal** does not affect this app on available evidence because it uses the on-device SQLite API, but must be confirmed by compile + DB tests.
- **`expo-linking` audit failure** is a packaging/tooling issue, not an SDK incompatibility; resolve at baseline before upgrades.
- **npm latest ≠ SDK target** for several packages (reanimated, worklets, gesture-handler, svg, async-storage, TypeScript). Treat the SDK 58 template/`expo install --fix` output as the source of truth and record the resolved lockfile at each migration step.
- **[A] Unverified peer/API details:** exact `lucide-react-native` peer compatibility with RN 0.88/React 19.3; `react-native-markdown-display` usage/compat; `GestureHandlerRootView` requirement; `@expo/vector-icons` import presence; final TS version and `@types/react` version from template. These are checklist items for the first SDK 58 install/prebuild, not assumed failures.

---

## 8. Unity Ads integration feasibility report

### 8.1 Scope and supplied credentials [C/R]

| Item | Value | Status |
|---|---|---|
| Platform | **Android only** | Fixed scope; iOS configuration intentionally out of scope and must not be invented |
| Game ID | `800572484` | Supplied; configurable via build config (not secret, but keep out of source where practical via `app.json` extra/Android resource) |
| Banner placement | `BP_Banner_Android` | Supplied |
| Interstitial placement | `BP_Interstitial_Android` | Supplied |
| Unity Stats API key | **None** | Do not invent, do not add reporting/Stats API integration; no server-side reporting required |
| Ad formats | Banner + interstitial only | No rewarded video, no app-open ads, no offerwall, no promoted installs/mediation |
| Unity SDK candidate | `com.unity3d.ads:unity-ads:4.22.0` (Maven) | Docs reviewed from Unity Ads Android 4.22.0; needs Part 2 build spike |
| RN wrapper | None maintained | `react-native-unity-ads@1.0.3` last modified 2022-06-26 is stale and unsuitable for RN 0.88/New Arch/SDK 58; custom local Expo Module required |

**Feasibility verdict:** **Feasible with a mandatory native spike; not yet proven.** The conceptual integration is straightforward (initialize once, load banner into an Android view, load/show interstitial at controlled moments). The material unknowns are the **Expo SDK 58 Android toolchain (AGP 9.2.1, Kotlin 2.2, R8 default, New Architecture/expo-modules 2.0)** versus Unity Ads 4.22.0 documented requirements/tooling and the **Expo Modules view integration for a banner**. Those must be verified by a minimal spike build before committing to production ad code.

### 8.2 Unity Ads 4.22.0 requirements and API summary [C from Unity docs]

- **Dependency:** Maven `com.unity3d.ads:unity-ads:4.22.0` (verify resolved transitive dependencies; docs note protobuf-lite, not full protobuf — watch for conflicts with other libraries/app build config).
- **Build requirements (docs):** Android Gradle Plugin ≥ 4.2 **up to 9**; minSdk 19+; compileSdk 33+; Java 8; Unity docs cite Kotlin 2.1.x tooling. Expo SDK 58 uses AGP 9.2.1 (within stated "up to 9" boundary) and **Kotlin 2.2**, which is newer than the documented Kotlin line — a compatibility risk, not a confirmed failure. Unity Ads 4.20+ ships R8 keep rules (consumer/proguard rules), relevant because SDK 58 enables R8 by default with `proguard-android-optimize.txt`; verify minified release build and runtime.
- **Initialization:** `InitializationConfiguration.Builder(gameId).withTestMode(true|false)` (exact builder API per docs) passed to `UnityAds.initialize(activity, configuration, listener)`. Initialization must occur once, on the main thread, with an Activity context; it should be lazy/idempotent and respect consent state before ad requests. Test mode must be enabled in development/debug builds and disabled in production; test mode shows test ads, does not generate revenue, and must not be used to fake production behavior.
- **Banner:** Create `BannerShowListener` (impression/click/show failure), build `BannerConfiguration.Builder(placementId, BannerSize(...), listener)` (fixed `320x50` or adaptive/anchored options supported), then `BannerAd.load(...)` with a `LoadListener<BannerAd>`; on success obtain the banner `View` via `ad.getView()` and place it in the layout. Banner lifecycle (refresh/expiry, view attach/detach, pause/resume) must be handled by the native module; no ad load before consent/eligibility, no loading on every recomposition.
- **Interstitial:** Build load config with placement ID, call `InterstitialAd.load(...)`; retain loaded instance; handle expiry (`onAdExpired`/listener) by clearing and (optionally) reloading under policy; call `show(activity, ShowConfiguration, InterstitialShowListener)` with lifecycle callbacks (started, clicked, completed/closed, failed). Never call `show` without a loaded ad; treat load/show failures as non-fatal, never blocking core actions.
- **Consent/privacy APIs:** Unity Ads exposes privacy APIs, not a consent UI. Confirmed APIs include `UnityAds.setUserConsent(boolean)`, `UnityAds.setUserOptOut(boolean)`, and `UnityAds.setNonBehavioral(boolean)` (for child-directed/non-behavioral contexts), with framework-specific guidance (GDPR/CCPA/child data laws). The app/owner must provide the consent experience (CMP or custom) and pass the resulting signals before initialization/requests as Unity requires. Do not infer consent or default to personalized ads without a lawful basis and owner/legal decision.
- **Unity-provided Google Play Data Safety disclosures (per Unity docs):** approximate location; identifiers; purchase history; ad interactions; app usage/other actions; diagnostics; device or other IDs; data encrypted in transit; users can request deletion. These are Unity's own disclosures for its SDK and must be reflected consistently in PakiGPA's Data Safety form and privacy policy; the app also processes locally stored academic data that never leaves the device (except user-initiated backup/PDF sharing).
- **Other constraints:** No Stats API key is provided → no automated revenue/impression reporting in scope. Do not add mediation adapters, Unity LevelPlay, or other networks. Do not add rewarded or app-open formats. Unity docs note mediation partners initialize the adapter themselves; this app is a direct integration, so own initialization is correct.

### 8.3 Compatibility risk register (spike questions) [R]

| ID | Spike question | Severity if unproven | Evidence required in Part 2 |
|---|---|---|---|
| U-01 | Does `unity-ads:4.22.0` build with Expo SDK 58's AGP 9.2.1 + Kotlin 2.2 + Gradle wrapper? | **P1** (blocks ads) | Successful `:app:assembleDebug` and `:app:bundleRelease` (R8 on) with the module linked |
| U-02 | Do Unity's R8 consumer rules merge cleanly and does a minified release build initialize/load/show test ads? | **P1** | Minified release build installed on device; test-mode init + banner load + interstitial load/show logs; no `ClassNotFoundException`/R8 warnings |
| U-03 | Any dependency conflict (protobuf-lite, AndroidX, Kotlin stdlib, coroutines, okhttp) with Expo/RN libraries? | **P1** | `./gradlew :app:dependencies` diff + successful build; no duplicate classes errors |
| U-04 | Does Expo Modules 2.0 (annotation-based Kotlin) support exposing the banner Android `View` cleanly under New Architecture? | **P1** | Working module view component rendering a `320x50` test banner on device in SDK 58 preview build |
| U-05 | Do `unity-ads` class names/methods in 4.22.0 match the reviewed docs (initialization builder, banner loader, interstitial loader/show listener, consent setters)? | **P2** | Compile-time proof from actual AAR API; adjust Kotlin wrapper accordingly |
| U-06 | Does manifest merger add permissions/activities (e.g., `INTERNET`, `ACCESS_NETWORK_STATE`, `AD_ID`, Unity activities) and do they align with app.json `android.permissions` and Play declarations? | **P2** | Merged manifest report inspected; permissions documented; app.json `[]` not assumed final |
| U-07 | MinSdk/CompileSdk compatibility with SDK 58 defaults and current `app.json` (no explicit android min/target config yet)? | **P2** | Gradle config inspection; install/run on min SDK device/emulator if feasible |
| U-08 | Consent ordering: can consent signals be applied before `initialize`/first ad request reliably, including app restart where stored choices exist? | **P2** | Instrumented sequence logs/notes; tests for granted/denied/non-behavioral flows |
| U-09 | Offline/no-fill behavior: does initialization/load fail gracefully without ANR/crash; can retry be throttled and cancelled on background? | **P2** | Airplane-mode device test; no core-feature delay; bounded retry logs |
| U-10 | Performance/startup impact: initialization time, memory/binary size increase in release | **P2** | Cold-start timing delta; APK/AAB size delta; memory snapshot before/after |
| U-11 | Activity/lifecycle: banner survives navigation/rotation (portrait-only) and is destroyed when screen unmounts; no leaked Activity/context | **P2** | Screen navigate loop + memory leak check; no crash on modal/back |
| U-12 | Test-mode safety: production build cannot initialize test mode; dev cannot accidentally serve live ads | **P2** | Build flags inspection and runtime logs in debug/release builds |
| U-13 | Policy/test ads: Unity test ads may show test creatives; verify no policy-violating or placeholder UI leaks into production | **P3** | Device screenshots debug vs release; owner review |

**Spike definition of done:** minimal local module in a throwaway branch, one test-mode banner and one test-mode interstitial with the supplied game/placement IDs, debug + minified release builds on Android emulator and one physical device, offline and no-fill paths observed, merged manifest captured, startup/size deltas measured, and a short spike report. **If the spike fails on toolchain compatibility, ads must not be enabled in the SDK 58 release; fall back to shipping the SDK 58 upgrade without ads and re-plan (owner decision D-02).** No alternative ad network or React Native wrapper is recommended without a new decision.

### 8.4 What must not be done [C/R]

- Do not use `react-native-unity-ads` (stale) or other unmaintained wrappers; do not embed an existing native project shell unless owner explicitly changes workflow.
- Do not add iOS Unity code, pods, plist keys, or iOS placement IDs; the module should be Android-only and compile as a no-op/absent on iOS if the project still builds iOS.
- Do not request Unity Stats API integration, API keys, or invent reporting credentials.
- Do not add Unity LevelPlay/mediation/other ad networks, rewarded video, app-open ads, or offerwall.
- Do not initialize/load ads before consent gating and eligibility checks; do not put ads on onboarding, legal, consent, data-entry forms, loading/error states, or core calculation screens in a way that blocks use.
- Do not claim “no ads/tracking/third parties” anywhere after integration; do not populate Data Safety as “no data collected.”

---

## 9. Android native integration architecture

### 9.1 Recommended architecture [R]

```
┌─────────────────────────────── JavaScript / TypeScript ───────────────────────────────┐
│ app/* screens                                                                          │
│   └─ AdSlot (banner placeholder) / AdCoordinator API (interstitial eligibility, show)  │
│        │                                                                               │
│        ▼                                                                               │
│ src/ads/AdProvider (React context, no UI logic leaks into feature screens)             │
│   ├─ consentStore  ──► existing/new AsyncStorage keys (separate from pakigpa.settings) │
│   ├─ frequencyStore ──► local caps (session/day/time-since-shown/action count)        │
│   ├─ adsFeatureFlags ──► build-time + local kill switch; ads enabled only if consented │
│   └─ platform adapter (Android only)                                                    │
│        │                                                                               │
│        ▼                                                                               │
│ Local Expo Module: modules/pakigpa-ads                                                  │
│   ├─ src/index.ts (typed JS API: initialize, setConsentSignals, loadBanner,             │
│   │                 loadInterstitial, showInterstitial, events, isAvailable)            │
│   ├─ expo-module.config.json                                                            │
│   ├─ android/build.gradle  (implementation("com.unity3d.ads:unity-ads:4.22.0"))         │
│   └─ android/src/main/java/.../PakigpaAdsModule.kt + Banner view + config              │
│        │                                                                               │
│        ▼                                                                               │
│ Unity Ads Android SDK 4.22.0 (initialization, BannerAd, InterstitialAd, privacy APIs)   │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

**Why a local Expo Module + config plugin:** Expo SDK 58 uses Expo Modules 2.0 and New Architecture; a local module in the repo (e.g., `modules/pakigpa-ads`) is versioned with the app, has no third-party wrapper dependency, exposes only the two required formats, keeps consent/placement policy in our code, and can be conditionally compiled/configured by platform. A config plugin can wire Android manifest entries/placements or build config if needed; most dependency wiring can live in the module's Gradle file and be autolinked, but verify the SDK 58 autolinking + plugin pattern in the spike.

### 9.2 Native module contract (proposed, not implemented) [R]

**JS/TS API (Android only; on iOS resolves as unavailable/no-op):**

| Method / event | Semantics |
|---|---|
| `getAvailability(): Promise<{supported: boolean; initialized: boolean; testMode: boolean}>` | Reports platform/build capability without initializing |
| `initialize(options): Promise<{initialized: boolean; error?: string}>` | Called once on main thread with Game ID from config; applies test mode from build flag; idempotent; does not load ads |
| `setConsent(state): Promise<void>` | Receives explicit consent signals (e.g., `personalizedAllowed`, `nonBehavioral`, `optedOut`, `consentSource`) and calls the appropriate Unity privacy APIs **before** initialization/requests per documented ordering; no defaults that imply consent |
| `loadBanner(placementId): Promise<{loaded: boolean; error?: string}>` / native view component | Banner view is created and managed by native code; JS mounts `<AdBanner />` only when eligible; native handles load/impression/click/failure callbacks |
| `loadInterstitial(placementId): Promise<{loaded: boolean; error?: string}>` | Preloads only when eligible; caches one ad; clears on expiry/show/failure |
| `showInterstitial(placementId): Promise<{shown: boolean; error?: string}>` | Shows only if loaded and currently eligible; resolves on dismissed/failed |
| Events | `onBannerLoaded`, `onBannerFailed`, `onBannerImpression`, `onBannerClicked`, `onInterstitialLoaded`, `onInterstitialFailed`, `onInterstitialShown`, `onInterstitialClosed`, `onInterstitialClicked` — forwarded as typed JS events; PII-free telemetry only in dev logs (no analytics backend) |

**Module responsibilities:** hold Unity Ads references, ensure main-thread calls, initialize once, propagate errors without crashing, release banner view/ad objects on unmount, handle app foreground/background, and expose no arbitrary placement/format API beyond the two configured placements. **Config plugin responsibilities (if needed):** ensure Android-only setup, manifest entries, build flags/test-mode constants, optional ProGuard/R8 consumer rules combine. Placement IDs and Game ID should live in config (e.g., `app.config.js`/plugin props or module resources) rather than scattered in UI; never in JS business logic.

**TypeScript ad subsystem (`src/ads/`) [R]:**

- `AdProvider` context initialized after app settings/data ready (never blocks `ready` or core UI). Reads local ad state/consent from separate storage keys (e.g., `pakigpa.ads.v1`) — do not overload `pakigpa.settings.v1` with ad consent unless owner/legal decides; avoid backup restoring consent. If consent is required and absent, no requests are made.
- `AdCoordinator` pure-ish state machine: `unavailable → disabled/no-consent → initializing → ready → bannerVisible / interstitialLoading → loaded → shown → cooldown`. It combines: build enabled flag, owner kill switch (local/remote config not in scope), consent state, network availability inferred from failures/AppState (no new connectivity dependency required in initial version), frequency caps, placement eligibility per route.
- `useBannerAd(placementKey, screenId)` hook/component with explicit asynchronous mount: renders fixed reserved/placeholder height only when allowed or collapses cleanly (no layout jump if not allowed); destroys native view on unmount.
- `useInterstitialTrigger()` helper used only at approved breakpoints; asks coordinator whether an interstitial is eligible and loaded; **never** automatically blocks a save/export/navigation action. Save/navigation completes first; show attempt is best-effort.
- `frequencyStore`: timestamped counters in AsyncStorage (session count in memory; daily/last-shown persisted with day boundary in local timezone); conservative defaults (Section 10.3), resettable for tests/consent change (consent change resets ad state but not abuse-relevant caps where lawful).
- **Offline-first behavior:** core GPA features never import the native module at runtime except through the provider; no core flow awaits initialization/ads; when offline, initialization/load failures are swallowed with backoff, no blocking spinner; banners collapse/retain non-jarring placeholder; interstitials simply never show. All user data remains local; no user data is passed to Unity ads APIs besides consent flags required by SDK and standard device signals collected by the SDK itself.
- **Error handling:** module catches all native exceptions, returns structured failures, logs only in dev; invalid Game ID/placement errors surface during the spike, not at runtime for users; an `ErrorBoundary`-like ad error boundary prevents ad UI crashes from breaking the app.

### 9.3 Android manifest and build integration checklist [R]

1. Inspect merged manifest after adding dependency: `INTERNET`, `ACCESS_NETWORK_STATE`, `com.google.android.gms.permission.AD_ID` (may be merged from Unity SDK/Google Play Services), Unity activities/receivers, and any exported components. Update `app.json` `android.permissions` only as required and after reviewing necessity; do not leave `android.permissions: []` while assuming the merged manifest is empty.
2. Confirm app-level `minSdk`/`targetSdk`/`compileSdk` after SDK 58 prebuild; Unity needs minSdk ≥19/compileSdk ≥33 (Expo 58 defaults likely exceed; record actuals).
3. R8/proguard: SDK 58 enables R8 with `proguard-android-optimize.txt`; verify Unity's consumer rules are picked up from the AAR; add minimal app rules only if spike shows need; never disable R8 to work around missing rules without owner approval (release size/security implications).
4. Ensure `withTestMode` comes from a build-time flag that cannot accidentally be true in production: e.g., debug build type/BuildConfig + JS `__DEV__` check in tandem (defense in depth), verified in release.
5. Keep ad init lazy after first render and after consent resolution; measure cold-start delta; if initialization delays core readiness, move to idle/after first interaction while respecting Unity requirements.
6. If a config plugin is used, make it idempotent and Android-scoped; verify `npx expo prebuild --clean --platform android` twice yields stable diff; do not alter existing `expo-router`/`expo-sqlite` plugin behavior.
7. No iOS module target/config; if the JS package is imported on iOS, return `{supported:false}` without native calls. Confirm bundler resolves platform-specific entry (`index.android.ts` vs no-op `index.ios.ts` or Platform guard).
8. No new network permissions in JS app code; all HTTP/ad traffic is inside Unity SDK. No user academic data sent by our code to ads.

### 9.4 Security and separation principles [R]

- Ads module must never receive course/degree/GPA/backup content. Treat ad subsystem as untrusted third-party boundary.
- Consent state and ad frequency counters must be local and tamper-evident only as far as normal app storage (not security-critical); never store secrets in AsyncStorage.
- Game ID and placement IDs are not secrets, but don't hardcode API keys or Stats credentials (none provided).
- Validate/whitelist placement keys in JS and Kotlin; do not accept arbitrary placement IDs from deep links or remote input.
- Deep links (`pakigpa://`) must never open or trigger interstitials directly; ad show only via coordinator breakpoints after user navigation/action.

---

## 10. Advertising placement strategy

### 10.1 Experience principles [R]

1. **Never charge the user's core task for an ad.** Calculations, course entry/saving, semester creation, planner results, trends, backup/restore, PDF export, onboarding, legal/consent screens must complete without an interstitial and never wait on ad loading.
2. **Conservative, predictable, dismissible.** No auto-playing video, no app-open ads, no rewarded, no offerwall, no deceptive buttons or fake UI, no ads that resemble app controls or academic content. Every ad is clearly an ad (where format permits a label), visually separated from app UI with clear spacing and neutral container.
3. **Consent-gated and audience-safe.** Ads initialize only when legally permitted and after consent state is resolved for the user's region/age. Under-18/child-directed/non-behavioral modes prohibit personalized advertising as required.
4. **Offline-first.** No ad-related error, loading state, or missing network may block or degrade core app; banner slots collapse gracefully; interstitial attempts are no-ops offline.
5. **Frequency-capped and kill-switchable.** Build-time flags plus local state let ads be disabled instantly (e.g., for policy issue or bad fill). Caps below are conservative defaults for owner approval, not legal requirements.

### 10.2 Format placement map [R]

| Screen / flow | Banner | Interstitial | Rationale / conditions |
|---|---|---|---|
| Onboarding (all 4 steps) | **No** | **No** | First-run trust, legal disclosure; never interrupt setup |
| Legal (Privacy/Terms) & consent screens | **No** | **No** | Must be readable; no confusion with legal choices |
| Home — hero/cumulative area | **No banner inside hero/cards** | **No** on launch | Keep GPA/ring primary; a single inline banner **below the semester list content** (not sticky over list, not overlaying cards) is the only permitted Home placement, shown only when content exists and not during loading/empty/error |
| Home — bottom inline slot | **Yes (inline, single)** | — | After last semester item plus spacing; collapses if not loaded/eligible; label “Advertisement” if presentation requires; hidden during first session? (owner decision D-05) |
| Semester detail (course list) | **No** inside list/actions; optional single inline banner **after** course list if list is non-empty | **No** | Avoid mis-taps near grade actions; preserve focus on academic data |
| Course editor / New semester / modals / keyboard open | **No** | **No** | Data entry; keyboard and validation errors; avoid accidental taps |
| Planner (what-if/target finder) | **No** inside inputs/results; optional single inline banner below the planner cards | **No** | Keep calculation flow undistracted; no ad near input sliders/fields |
| Trends (chart) | **No** on chart/cards; optional single inline banner after chart/cards | **No** | Avoid chart occlusion and confusion with data |
| Degrees / Scales / Scale builder | **No** on forms; optional single inline banner on list screens below content (Degrees/Scales list only; **never** scale builder) | **No** | Editing scales/degrees is destructive-sensitive |
| Settings | **No** (keep settings clean and trustworthy) | **No** | Privacy/legal/control surface; avoid dark-pattern perception |
| Support / About | **No** | **No** | Small utility; no value and risks accidental taps near share/rate |
| After PDF export share sheet dismissed | **No** | **Optional only** under strict caps | Natural completion break, but owner may prefer no interruption after share; default recommendation: do not show immediately after export; if enabled, only after share sheet closed and not first export |
| After backing up/restoring data | **No** | **No** | High-trust/sensitive data flow; never after restore failure/success |
| After deleting data / destructive confirmations | **No** | **No** | Never monetize distress or errors |
| After completing an optional non-critical flow (e.g., returning Home after adding a course and then navigating away) | — | **Optional** at most per caps | Better defaults: none in v1; evaluate only after measuring retention/no complaints. If used, minimum session/action thresholds below |

**Recommended v1 launch posture:** **banner-only** on Home (and optionally one other non-critical list screen, e.g., Trends below chart) with **interstitial disabled by default** until baseline metrics/UX review; if owner requires interstitial revenue, enable only under the caps in 10.3. This is a recommendation; owner must decide D-03/D-04.

### 10.3 Conservative frequency caps (proposed defaults) [R]

| Rule | Proposed default | Notes |
|---|---|---|
| Ads disabled | First session / first 3 minutes after first launch (banner may appear only after onboarding + first meaningful screen; interstitials never) | Configurable constants; reduces first-impression harm |
| Interstitial eligibility | Not before ≥2 completed sessions AND ≥5 meaningful actions (e.g., course saved, semester viewed) | Action count local, excludes ad interactions |
| Interstitial cooldown | ≥5 minutes between interstitials; ≥10 minutes after an interstitial is closed without click (or ≥3 minutes after click; decide in owner review) | Conservative |
| Interstitial session cap | ≤1 per session | Never stacked; no preloading next show immediately after close |
| Interstitial daily cap | ≤2 per calendar day (local timezone) | Resets at local midnight; persisted |
| Banner refresh | Controlled by Unity SDK policy/auto-refresh only; no manual rapid reload loops; reload on screen mount subject to backoff | Don't hammer no-fill |
| No-fill / offline backoff | No retry sooner than 60 s; exponential up to 15 min while app foreground; stop retries in background | Battery/data friendly; no infinite loop |
| No-ad zones | Forms, modals, keyboard-open, onboarding, legal, consent, settings, errors, offline mode | Hard-coded eligibility checks |
| Test-mode guard | `__DEV__` or debug build → test mode; release → live mode; test builds excluded from frequency-cap tuning data | Verify via runtime logs |
| User control (future/if consent framework requires) | Ad privacy settings entry to change consent; if “do not sell/share/personalized = off” chosen, either non-personalized ads or no ads per owner/legal decision | Must be honest and functional |
| Kill switch | Local constant/build flag; if native module fails or policy review fails, disable ads without crashing | No remote server in v1; app update can disable |

**Anti-dark-pattern rules:** no “close” button disguised as content, no ad layout that mimics grade rows/CTA buttons, no full-screen interstitial before user action completes, no “watch ad to calculate/export/restore” (rewarded not in scope), no ad on empty state as primary content, no ads on error screens.

### 10.4 Measurement without Stats API [R]

No Stats API key exists and no analytics SDK is added in scope. Operational measurement is limited to: local dev logs (debug builds), observing ad callbacks in testing, EAS/Play Console crash/ANR and store metrics, and qualitative owner/device review. If revenue/impression analytics are later desired, that is a separate privacy-reviewed owner decision (not Part 2 unless authorized).

---

## 11. Privacy and compliance requirements

> This section is a compliance-oriented engineering checklist based on reviewed Google Play and Unity documentation, **not legal advice**. Privacy policy and Terms wording, Data Safety answers, audience declarations and consent design must be reviewed/approved by the owner and qualified legal/privacy counsel before release.

### 11.1 Current-state conflicts that must be fixed before ads [C]

The app currently makes categorical promises that become false the moment Unity Ads ships. Every occurrence must be rewritten consistently (and versioned with a new effective date, replacing hard-coded `28 August 2026`):

| Location | Current claim (confirmed) | Conflict / required change |
|---|---|---|
| `src/legal/documents.ts:94-130` | Claims no data collection/ads/trackers, no third-party data, under-13 statement | Entire ad/privacy section must disclose Unity Ads SDK data practices, purposes, parties, retention/deletion, consent/opt-out, contact, children's policy; remove “no ads/no third-party” claims |
| `src/legal/documents.ts:45` (Terms) | States “no ads” | Remove/replace with ads-supported service description, ad provider relationship (Unity), no guarantee of ad availability/content, acceptable use, no ad-blocking mandate? (legal decision) |
| `src/legal/documents.ts:17` (Terms) | Acknowledges users under 18 | Align with age/audience decision; if under-18 allowed, state ad personalization/consent restrictions and parent/guardian terms |
| `app/onboarding.tsx:87` | “No login, no internet, no ads” | Rewrite disclosure: offline-first remains for core features, but ads require internet and third-party SDK; prominent disclosure before first ad/consent |
| `app/onboarding.tsx` step 0 Skip / `:273-286`; `AppContext.tsx:162-191` | Skip marks `legalAcknowledged` | Require explicit acknowledgment of Terms/Privacy (and ad disclosure/consent where applicable) before leaving onboarding or enabling ads; Skip must not set `legalAcknowledged` |
| `app/(tabs)/settings.tsx:130` | Share text: “100% offline, private and free” | Change to “offline-first for your GPA data; free with ads” (final wording legal-approved) and don't misstate privacy |
| `app/(tabs)/settings.tsx:329` | Footer: “No tracking” | Remove/replace; app has no first-party analytics/tracking, but Unity Ads SDK collects data as disclosed — cannot claim “no tracking” categorically |
| `README.md:5-7, 124` | “100% offline… no ads / AdMob not installed” | Update architecture/monetization docs to reflect ads SDK, internet permission, Data Safety; keep “local academic data” accurate |
| `STORE_LISTING.md:14` | “NO ADS, NO SUBSCRIPTION” | Update Play listing: “Contains ads”, ad-supported free app; no subscription claims unless changed; align short/full descriptions and screenshots (avoid “no ads” screenshots) |
| `app/support.tsx` share copy (line 130 per Settings audit; verify support share copy) | Similar offline/privacy claim | Audit every share/string source (grep for “no ads”, “offline”, “tracking”, “private”, “third part”) and update all |

Also audit for any other absolute privacy/offline strings via repository-wide grep in Part 2; the list above is confirmed but not claimed exhaustive.

### 11.2 Google Play Data Safety [C/R]

Confirmed policy expectations (Google Play Data safety + User Data policies):

- **Must declare Unity Ads SDK data collection/processing** in Data Safety. Unity's own published disclosures list: approximate location, identifiers, purchase history, ad interactions, app usage/other actions, diagnostics, device/other IDs; encrypted in transit; deletion requests supported. The app's Data Safety form must reflect the actual SDK version integrated and the app's own practices (local academic data not collected/transmitted by the app; user-initiated PDF/backup sharing goes to user-selected destinations, not developer servers).
- **Do not tick “No data collected” or “No data shared.”** The app will have third-party ad SDK collection/sharing for advertising/analytics/fraud prevention purposes as applicable. Review Google's definitions of “collection” and “sharing” and complete per data type, purpose, optional/required, and whether users can request deletion. Pricing/ad personalization choices must match the consent implementation.
- **Data deletion:** local data is deleted via in-app Clear data/uninstall; Unity SDK data deletion requests are handled per Unity's documented process (link in policy); provide a privacy contact (already support/contact exists — verify address works).
- **Policy consistency:** Data Safety, privacy policy, store listing, in-app disclosures and actual SDK behavior must agree. Discrepancies are a common enforcement trigger.
- **Independent security review / data safety badge:** not required by this audit; evaluate only if owner pursues it separately.

### 11.3 Advertising ID (AD_ID) [C/R]

- Unity Ads/Play Services may merge `com.google.android.gms.permission.AD_ID` and use the Android Advertising ID for ad personalization/measurement. If present in the merged manifest, the app must complete the **Advertising ID declaration** in Play Console (ads purpose, respect opt-out, no linking to persistent identifiers for children, etc.).
- Verify merged manifest after the Unity dependency spike (app.json currently declares `android.permissions: []`, which does **not** guarantee the final manifest lacks merged permissions). Document every added permission and its source.
- If the product decision is to avoid AD_ID, removing the permission requires confirming with Unity whether ads still serve (likely limited/non-personalized) and aligning with owner/legal decision; do not silently strip permissions/consumer rules.
- For users who opt out of ad personalization or where child/non-behavioral mode applies, pass the appropriate Unity privacy signals (`setUserOptOut`, `setNonBehavioral`, `setUserConsent`) and ensure frequency/format behavior does not circumvent choices.
- Do not use AD_ID or any device identifier for first-party analytics—there are none in scope—and never combine it with academic data.

### 11.4 Consent (GDPR / UK GDPR / UMP-style / CCPA) [C/R]

- Unity Ads SDK provides consent/privacy APIs but **no consent UI**. The app must implement or integrate a compliant consent mechanism before requesting personalized ads where required (EEA/UK/Switzerland and other opt-in regimes; CCPA/CPRA opt-out of sale/sharing in California as applicable).
- **Recommended approach for Part 2 planning:** use a Google-certified UMP-style CMP or a custom consent flow reviewed by counsel; but be precise: UMP (Google User Messaging Platform) is Google's consent SDK and normally pairs with AdMob/Google demand; using it with Unity Ads requires verifying whether it meets Unity's IAB TCF/GDPR requirements or whether a CMP that supports IAB TCF v2.2/CCPA signals should be chosen. Because no CMP is currently installed and no consent vendor is chosen, the **owner must select/approve a CMP and legal text** (Section 18 D-03/D-04). Custom consent is possible but higher compliance risk without legal review.
- **Ordering requirement:** collect/load consent state, call Unity privacy APIs, then initialize/request ads per Unity documentation and applicable framework guidance. Rework app startup so ads never initialize before consent state is resolved. On consent change, update APIs and discard/refresh preloaded ads as required.
- **Signals to pass:** user consent for personalized ads; opt-out/objection; non-behavioral/child-directed flags when applicable; IAB TCF string if Unity/CMP integration supports it (verify in spike/docs). Do not use “forced consent” walls where core local GPA features can be used without ads; if user declines non-essential ad personalization, offer non-personalized ads or no ads (owner choice) without blocking core features.
- **Local storage:** persist consent evidence/version (e.g., `pakigpa.ads.consent.v1`) separately from backup/settings so restore doesn't grant consent; include ability to reopen privacy choices in Settings (e.g., “Ad privacy choices” row when ads enabled).
- **CCPA/CPRA:** if applicable, honor opt-out of sale/share; Unity's CCPA signals (`setUserOptOut`) / GPP/IAB strings as supported; legal counsel determines applicability and wording.

### 11.5 Children's / families / audience policy [C/R]

- Google Play **Families** policy applies if the app targets children (roughly under 13 depending on local definitions; Families program definitions are specific) or a mixed audience including children. Key requirements from reviewed policies: only Families self-certified ad SDKs; **no personalized advertising** to children; mixed-audience apps must use a neutral age screen so children receive non-personalized ads; privacy policy and Data Safety must match; content/ads must be appropriate.
- Unity Ads `com.unity3d.ads:unity-ads` (4.0.1+) appears on Google's self-certified ads SDK list (per research); even if eligible, any Families/mixed-audience use requires configuring non-behavioral/non-personalized mode (`setNonBehavioral(true)` / child-directed flags per Unity docs), disabling personalized consent, and possibly suppressing certain formats. Unity child-data-law docs require publisher to specify whether app targets age-restricted users and apply appropriate controls.
- **Product reality:** PakiGPA is aimed at university students, but Terms acknowledges users under 18; it may attract secondary-school students in Pakistan. The owner must decide target audience and Play content/audience declarations:
  - **Option A (recommended for simplicity/compliance):** target **13+ / general student audience excluding under-13 children**, explicitly state age requirement in Terms/onboarding; still handle under-18 users lawfully and do not use personalized ads if legal advice requires; do not opt into Families program. Note: “13+” does not automatically avoid child-ad laws in all regions (e.g., GDPR child age can be 16).
  - **Option B:** mixed audience incl. children → implement neutral age screen, child-directed flags, only certified SDK + non-personalized ads, likely disable personalized ads; higher product/legal burden and likely worse ad fill/revenue. This audit does not recommend unless owner explicitly wants under-13 audience.
  - **Option C:** ship SDK 58 upgrade without ads until audience/consent/legal work is approved. This is the safe fallback if decisions are delayed.
- Whichever option: update onboarding/Terms/Terms line 17/line 126 under-13 statement, Play Console audience & content settings, Families questionnaire if applicable, and store listing.

### 11.6 Required policy/content deliverables before enabling ads [R]

1. **Rewritten Privacy Policy** (in-app + hosted URL for Play listing): what is local vs collected by Unity, data types, purposes, legal bases (if applicable), third parties (Unity Technologies), international transfers, retention/deletion, opt-out/consent choices, children's privacy, security/encryption in transit, contact, effective date/version, change notice. Hosting a public URL is required for Play store listing; repo currently has in-app legal documents only — owner must provide/approve a hosted URL.
2. **Rewritten Terms of Service**: ad-supported service, no “no ads” clause, third-party ad provider, age eligibility/audience decision, acceptable use, disclaimer (GPA calculations are planning aids, verify with university), limitation of liability (legal-approved), termination/local data, governing law (existing terms presumably contain; legal review).
3. **Onboarding disclosure**: concise truth-in-advertising explanation before first consent/ads (“PakiGPA is free and supported by ads from Unity. Your GPA data stays on your device. Ads may use device data…”), link to Privacy/Terms, explicit acknowledgment; **no pre-ticked consent**; Skip must not bypass legal acknowledgment; if consent required in region, collect before ads; allow use of core app if declined (non-personalized/no ads).
4. **Settings privacy controls**: Ad privacy choices (reopen consent / change personalized ads), link to privacy policy (hosted URL), “About ads” static disclosure, data deletion info; ensure theming/haptics/restore unaffected. No dark-pattern opt-out.
5. **Store listing & Play Console**: “Contains ads”; Data Safety fully completed; Advertising ID declaration; target audience/content rating re-evaluated (currently education/student); privacy policy URL; families declarations if applicable; app content/ads declaration; review screenshots/text for “no ads”/“100% offline” claims. `STORE_LISTING.md` must be updated.
6. **README/contributor docs**: architecture overview mentions Unity Ads Android module, network permission, consent gating, test-mode instructions, no secret keys; remove “no ads/no internet” claims.
7. **Legal review + owner sign-off record**: store approved versions/effective date and approval in repo docs (non-code) before enabling production ads.
8. **QA checklist for policy**: verify no ads before consent, no ads in no-ad zones, Data Safety matches SDK version/disclosures, Unity version fixed (`4.22.0`), child/non-behavioral mode tested (including neutral age screen if Option B), restore doesn't import consent, uninstall/clear data behavior expected.

### 11.7 Security posture after ads [C/R]

- Ads add a network path. The app's own academic data remains local, but Data Safety must disclose SDK collection. Do not let the ad subsystem access app data.
- Keep `usesCleartextTraffic` disabled (default in modern Android/Expo; verify merged manifest); Unity docs state data encrypted in transit.
- Treat `android.permissions: []` claim as no longer true if Unity merges INTERNET/AD_ID; document final permissions in the release evidence.
- Consent strings/flags stored locally may be personal data in some jurisdictions; protect via app sandbox, don't log in production, don't include in backups (unless deliberately legal requirement; this audit recommends excluding ad consent/preferences from backup).
- No third-party analytics/crash reporting is in scope; adding any would require a new Data Safety/legal assessment.

---

## 12. UI/UX redesign blueprint

> **Status:** Proposed redesign only. Nothing in this section was implemented in Part 1. It is intended as the implementing specification for Part 2 after data-integrity fixes and SDK migration, or in parallel only where it does not destabilize migration verification.

### 12.1 Design diagnosis [C]

**Strengths to preserve:** central theme tokens (`src/lib/theme.ts`), a coherent reusable component kit (15 components), consistent indigo/teal “Academic Clarity” direction (also reflected in `stitch-designs/.../DESIGN.md`), generous hero moments on Home, clear calculator/traditional layout, and existing accessibility intent (roles/labels, 44 pt touch targets).

**Systemic weaknesses to redesign around:**

1. **Scale assumptions leak into every visual surface.** `GpaRing` hardcodes `/4`, `TrendChart` fixes the y-axis at 0–4, PDF prints `/4.00`, planner/target UI assumes 4.0, and calculator planning rejects >4 planned points while custom scales allow up to 5.0. This is both a correctness and trust problem for Pakistani universities using 5.0 scales.
2. **Silent failures and missing states.** Write failures are swallowed, restore failures invisible, duplicate semester fails without feedback, success toasts can be false. UI lacks a consistent state model for loading/saving/error/empty/partial/unresolved.
3. **Hidden academic logic.** Unresolved courses are excluded without explanation; in-progress courses are not clearly distinguished from missing grades; marks vs letter precedence is unexplained; target feasibility is clamped to 4.0.
4. **Dense, fragmented management flows.** Semester action bar packs four icon actions; course editing is a full modal per course; scales are a long text accordion; scale builder is a dense pseudo-spreadsheet; degree switching and editing are buried; destructive actions lack undo/impact preview.
5. **Trust and policy surfaces are outdated.** Copy promises “no ads / no tracking / 100% offline”; legal effective date is hard-coded; onboarding Skip bypasses legal acknowledgment. Ads/consent need first-class, calm, non-deceptive surfaces designed in from the start.
6. **Accessibility is intentional but untested.** No screen-reader/dynamic-type verification, no chart text alternative, fixed card heights risk clipping at large font sizes, modal focus behavior unverified; future ad and consent controls must meet the same bar.
7. **Visual inconsistency from literals.** Chart accent, gradients, tab bar RGBA/blur bypass tokens, and dark-mode contrast is unverified; blur on iOS vs solid on Android changes visual weight.

### 12.2 Redesign principles [R]

1. **Academic clarity first.** GPA, credits, scale name/max and progress-to-target must be legible at a glance, never ambiguous. Every number that depends on the scale says which scale it uses.
2. **Trust through truth.** No silent changes: show impact before destructive edits, explain exclusions, confirm results, never show success until persisted. All claims in UI copy must match actual behavior (including ads).
3. **Quiet, calm UI.** Generous spacing (existing 4-pt scale, extend to 8-pt rhythm for layout), fewer simultaneous actions, progressive disclosure for advanced edit actions, no urgent color except actual errors/destructive confirmation.
4. **One primary action per screen.** Clear hierarchy: primary CTA (e.g., Add course / Save changes), secondary actions in overflow/menus, destructive actions isolated.
5. **Scale-aware by construction.** Components accept `maxPoints`/scale context, never assume 4.0. Chart/ring/PDF/target feasibility derive from the active `GradingScale`.
6. **Ads are guests, not hosts.** Ads live in dedicated, clearly labeled slots outside task flows with reserved/collapsible geometry; no ad reduces clarity or intercepts actions. (See Section 10.)
7. **Accessible and adaptive by default.** Dynamic type, screen reader labels/order, reduced motion, 44×44 targets, edge-to-edge safe areas, light/dark/system themes, and compact/large layouts tested.
8. **Offline-first communication.** “On-device by default” is true for GPA data; explain clearly where internet is needed (ads, external links, share sheet) without conflating the two.

### 12.3 Information architecture and navigation [R]

**Keep the four-tab mental model** (recognizable, low switching cost): **Home**, **Plan**, **Progress**, **Settings** (current labels Home/Planner/Trends/Settings are fine; renaming optional and should not be coupled to SDK migration because it changes tests/screens). Proposed hierarchy:

- **Home (active degree overview)**
  - Degree switcher pill in header (opens quick sheet of degrees + “Manage degrees”).
  - Hero: GPA ring **scale-aware** (`3.42 / 4.00`, small caption “HEC · 4.00 scale”) + cumulative credits summary + target progress bar/“Set target” if configured; unresolved-warning chip when applicable.
  - Primary CTA: **Add semester**. Secondary quick action: **Add course** (select semester) if useful — evaluate in usability test.
  - Semester list cards: name, term badge, GPA, credits, course count, unresolved count; clear overflow menu per card (Edit, Duplicate, Move up/down, Delete) with duplicated success/failure feedback. Empty state explains first step and offers “Create your first semester.”
  - Sticky? No; inline only. Single ad slot below list (per Section 10), clearly separated.
  - Export transcript moved into a clear secondary button or header menu with scope preview (“Active degree • 6 semesters”).
- **Plan (what-if + target finder together)**
  - Segmented control: **What-if** | **Target CGPA** (replaces chaotic side-by-side inputs).
  - Context bar: current CGPA, completed credits, active scale.
  - What-if: editable planned-row list (course name optional, credits, grade picker); result card with projected CGPA, delta vs current, credits planned, feasibility; “Save as scenario” / “Clear” (and explanatory note it doesn't change real records); optional “Add to a semester” later only via explicit confirmation.
  - Target: inputs for target CGPA (bounded by scale max) and remaining credits (prefilled from degree total credits if set); result shows **achievable/not achievable**, required average (with impossible state instead of clamp), gap card, plain explanation; never says “perfect 4.0” generically.
  - No ads inside scenario/forms; optional inline banner below all content only if v1 policy allows (recommended none on Plan).
- **Progress (trends/insights)**
  - Header with active degree + scale chip.
  - Summary cards: best semester, latest GPA, cumulative trend, credits earned.
  - **Scale-aware chart** with y-axis derived from active scale (nice ticks, 0..max), clear labels, gap/skip annotations for semesters without GPA (“Not enough graded courses”), empty state with CTA to add courses, optional target line, and an accessible “View as list” table toggle.
  - List of semesters (virtualized) below chart; single optional ad slot at bottom (if policy allows), never inside chart.
- **Settings**
  - Sections: **Academic** (Manage degrees, Grading scales, active degree shortcut), **Preferences** (System/Light/Dark, Haptics), **Data** (Backup & restore with last-backup status, Clear all data), **Ads & Privacy** (Ad privacy choices, privacy policy links, “How ads work”), **About & Support** (Support, Rate, Share, version, legal links).
  - No ads on Settings.
  - Theme control: three-option segmented control with checkmark + description (“Matches your device”); haptics toggle with short description and disabled preview when unsupported.
  - Backup card: last backup date, Export backup CTA, Restore from file with file summary confirmation; clear error/progress states. Restore destructive warning lists counts and “Your current data will be replaced; an automatic safety copy will be saved first” (if implemented).
- **Global overlays**
  - **Consent/Ad privacy modal** (when/where required): plain-language choices, equal prominence for Accept/Decline as legally appropriate, link to Privacy, never pre-checked, re-openable in Settings. Design owned by selected CMP if one is adopted, styled to match tokens without deception.
  - **Toast/snackbar** system: success, error (with Retry where sensible), undo for destructive deletes (where safe), accessible live announcements.
  - **Error boundary fallback**: calm message, Retry/Restart guidance, link to support; no ad.

**Navigation simplifications:** move semester edit/duplicate/reorder/delete into a `…` overflow sheet with labeled rows instead of four permanent icon buttons; course editor becomes a focused screen/modal with clear “Add another course” option on save (reduces repeated navigation); Scale builder remains full-screen modal with sticky Save bar and grouped form sections.

### 12.4 Visual design system evolution [R]

| Area | Current | Proposed |
|---|---|---|
| Color tokens | Light/dark palette in `theme.ts`; literals in chart/gradients/tab bar | Complete semantic tokens: surface tiers (`surface`, `surfaceRaised`, `surfaceSunken`), content (`textPrimary/Secondary/Tertiary`, `textOnAccent`), border/outline, accent, positive/warning/critical + container/on-container pairs, chart series, ad container/label, scrim, focus ring. Keep indigo/teal identity aligned with Academic Clarity. No raw hex in components |
| Typography | Inter 400/500/600/700; typography scale in tokens | Keep Inter; add tabular numerals for GPA/credits, responsive type ramp (`allowFontScaling`), min 12 sp captions with contrast; define max lines/truncation rules; dynamic-type test at 200% |
| Spacing/layout | 4-pt spacing scale, cards/sections | Standardize 4/8-grid; screen horizontal padding token (20 dp), card padding (16 dp), section gap (24 dp); max content width for tablets (ignore if phone-only; `supportsTablet` is true on iOS → plan tablet layout or document phone-first constraint) |
| Shape/elevation | Radius scale + shadows | Consistent card radius (16), control radius (12), pill chips; elevation only for modals/sheets/toasts; darker theme uses tonal surfaces not heavier shadows |
| Controls | Custom Button/TextField/TextField rows etc.; some inline Pressables | Component variants with explicit states: default/pressed/disabled/loading/error/focus; Button sizes (primary/secondary/ghost/destructive); `TextField` with label, helper, error, prefix/suffix, inputMode numeric; `Select` sheet; `Switch`/`SegmentedControl` accessible components; minimum target 44×44 even for icon buttons |
| Icons | `lucide-react-native` | Keep; consistent 20/24 px; never icon-only without accessible label; add `…` overflow pattern |
| Feedback | Toasts via `src/lib/toast.ts`, Alerts, haptics | Central feedback primitives: inline field errors, banner alerts (error/warning/info/success), snackbar with undo, confirm sheet for destructive actions (with impact counts), loading skeletons for reads and spinners/inline disabled states for writes |
| Charts | Custom SVG `TrendChart`, fixed axis | Scale-aware chart component with accessible table alternative, responsive labels, tokenized colors, optional target reference line, empty/partial states |
| Motion | Default stack/modal transitions; limited animations | Subtle 150–250 ms fades/slides, respect Reduce Motion; no decorative looping motion; haptics mapped intentionally and gated by preference |
| Ads | None | Dedicated `AdSlot` surface: tonal container, “Advertisement” micro-label, fixed/collapsible height reservation, no primary-color CTA near it, respects safe areas/tab bar; hidden in no-ad zones |

### 12.5 Screen-by-screen redesign blueprint [R]

| Screen | Redesign blueprint | Key validations / acceptance (for Part 2) |
|---|---|---|
| **Onboarding** | Reduce perceived length; keep 4 steps but rewrite copy truthfully: (1) Welcome + offline-first GPA promise + concise ad disclosure (“Free, supported by ads”), (2) University scale selection with searchable list and preview, (3) Optional first degree profile (name, total credits, target), (4) Legal acknowledgment + explicit “Get started” (disabled until checked). Skip allowed only to defer profile setup, **not** legal acknowledgment or age/consent requirements; if ads consent required, place it after legal ack with Decline path that still allows core use. Remove “no ads/no internet” strings. | Skip never sets `legalAcknowledged`; every user sees accurate privacy/ad disclosure; TalkBack/VoiceOver step labels; back behavior works; system font scaling does not clip |
| **Home** | Degree switcher + scale chip in header; scale-aware hero ring & target progress; CTA row (Add semester primary, Export transcript secondary); unresolved/in-progress explanatory chip; redesigned semester cards with labeled overflow sheet (Edit, Duplicate, Move up/down, Delete); pull-to-refresh not needed (local) — omit; empty state with guided steps; optional single inline ad slot below list. Export invokes scope preview/loading/error handling. | Ring displays correct denominator for 5.0 scales; duplicate gives success/error toast and new semester appears; write failures visible; delete has undo or confirmation; screen-reader order logical; no ad near CTA/hero |
| **Semester detail** | Header with semester name + GPA/credits chips; scale label; course list grouped/sorted with clear drag-handle or overflow Move up/down; prominent “Add course”; empty course state; unresolved warning banner; overflow with Rename, Duplicate, Move up/down, Delete (with course-count confirmation). Edit modal closes only after persisted save; inline errors. | Marks-only course opens in marks mode and round-trips unchanged; editing via grade/letter preserves intentional field; duplicate creates independent copy with fresh IDs/order; reorder persists; failures toast; large list scrolls smoothly |
| **Course editor (new/edit)** | Focused form: Course name, Credit hours (numeric keypad, decimal comma accepted), Grading mode segmented “Letter grade” / “Marks (%)” (initialized from existing data; changing mode asks/clears only the other field with clear note), GradePicker sheet or marks input with live “Maps to grade: A / 4.00” preview, Save sticky bottom, Delete in overflow (edit mode) with confirmation; “Save & add another” secondary for new mode. Validation inline using single shared schema/parser. | No data loss on open/save; invalid values show inline and block save; success only after DB persisted; delete failure shown; keyboard/safe area and small-screen layout verified; screen reader labels & errors announced |
| **Planner (What-if)** | Segmented top “What-if / Target”; context strip; planned course row cards with credits + grade picker, add row, remove with undo; result panel sticky below/above list showing projected CGPA big, delta chip, credits planned, explanation; save named scenario sheet (persisted) + clear; explicit “Planning only — doesn't change your records.” | Scale-aware grade points/feasibility; no ref mutation in render; surviving navigation/app restart via persistence; empty state explains; numeric inputs accessible; no ads in inputs/results |
| **Target CGPA finder** | Within Plan tab segment; inputs Target CGPA (max = active scale max, inline bounds), Remaining credits (prefill total−completed, editable). Result card states achievable/not achievable, needed average, gap, and qualitative message. Show formula/assumptions expandable (“assumes all remaining credits graded on this scale”). | Impossible targets no longer show clamped 4.0; results consistent with calculator; 5.0 scales show correct bounds; zero/negative remaining credits handled; tests cover boundary values |
| **Trends / Progress** | Context header (degree + scale); summary stat row; scale-aware chart with y-axis auto max, tokenized colors, no-chart empty state, skipped-semester notes, accessible “Show data table” toggle; target line if set; virtualized semester history cards; optional inline ad below all content (only if policy allows). | Axis handles max >4; semesters with no GPA explained; screen reader gets table/summary; lots of semesters render acceptably; chart/token contrast in both themes |
| **Degrees** | List of degree cards showing name, scale name/max, cumulative GPA, credits, active badge; tap-switch primary action with clear checkmark; editing via detail sheet; Add degree CTA; delete confirmation enumerates semester/course counts + warns cascade; scale picker shows existing GPA impact preview before save if feasible; target/credits inputs optional with helper text. | Switching active degree updates Home/Plan/Progress; deleting custom scale impact not silent; degree mutations report failures; no stale active fallback surprise; at least 2 degrees test with TalkBack |
| **Scales** | Search field; active-degree/scale badge; built-in scale cards with name/university/summary + expandable grade table; custom scales section with created/used-by counts; primary “Create custom scale”; row actions Edit/Duplicate/Delete; deletion blocked or requires reassignment if used; empty custom state explains use case. | Custom scale list shows validation status; used-by counts accurate; delete guarded/reassigned; searchable and screen-reader friendly; no accidental deletion tap target |
| **Scale builder** | Sectioned form: Basics (name, university, kind, note), Grade rows as cards with letter, points, min%, max%; inline validation for duplicates/overlaps/gaps/coverage; optional visual 0–100 band preview; “Clone from built-in” entry; sticky Save/Cancel; unsaved-changes guard; delete only in edit with usage warning. | Schema rejects invalid; band coverage issues identified clearly (as validation rules finalized); edit persists and updates only intended scale; back discards after confirm; accessible reordering/removal |
| **Settings** | Sectioned list (Academic, Preferences, Data, Ads & Privacy, About). Theme segmented control with captions; haptics switch; Backup card (last backup date, Export, Restore, Restore result); Clear data destructive row with typed/confirm sheet and DB-success gating; Ad privacy choices (opens consent/CMP), Privacy Policy, Terms, Support; accurate footer (version/build; no “no tracking”); no ads. | All rows ≥44 pt and labeled; restore preview/errors shown; clear data only resets after DB wipe succeeds; legal links open hosted/in-app current versions; theme/haptics/consent persist correctly |
| **Support** | Simple grouped cards: Contact/support email action, Rate app, Share app (updated truthful copy), FAQs (short: scales, backups, ads/privacy), About/version/legal links; no ads; graceful unavailable states for store rating/email apps. | External link failures show non-blocking message; sharing copy truthful; no outdated no-ads claims |
| **Legal (Privacy/Terms)** | In-app readable render with current effective date/version, table of contents/headings, hosted URL link, ad disclosure summary at top of Privacy; loading/error state if content markdown fetch used (currently local strings — keep local strings for offline availability, hosted URL for Play listing); accessible heading structure. | Effective date matches store/hosted docs; no stale “no ads/no data” statements; text scales; screen reader navigation works |
| **Error boundary / crash fallback** | Calm full-screen fallback: “Something went wrong”, local data is safe message (only if verified), Retry via re-render where safe, instructions to reopen, contact support; no ad. | Does not loop; accessible; logging only in dev |

### 12.6 State and feedback specification [R]

Every data screen must explicitly design and test these states:

- **Loading:** initial app hydration uses splash; in-screen reads are synchronous so avoid fake spinners; mutations show inline button `loading` and disabled state; restore/export show progress/cancellation where feasible. `Skeleton` may be used for future async work only; currently unused.
- **Empty:** purposeful copy + primary action (no blank cards). Examples: no degrees → onboarding/create first degree; no semesters → Add semester; semester with no courses → Add course; no graded courses → explain GPA appears when grades exist; no custom scales → Create custom scale.
- **Partial:** unresolved/in-progress courses highlighted with counts and a path to fix them, never silently excluded; semesters with <1 graded course show “No GPA yet” with explanation.
- **Error:** field-level inline messaging tied to schema; action-level toast/banner with plain-language cause and recovery (Retry where meaningful); no raw SQL/stack traces; global error boundary for fatal rendering.
- **Saving/success:** only confirm after repository resolves successfully; for multi-step flows, keep user on screen on failure with input preserved (never dismiss modal then toast failure).
- **Destructive:** confirmation includes exact scope/counts; prefer undoable snackbar for recoverable deletes and explicit destructive sheet for cascade deletes; never auto-delete without confirmation e.g. scale in use should be blocked/reassigned not silently changed.
- **Offline/no-fill (ads only):** collapse banner, no blocking overlay, no retry storm, no error dialog; core features unaffected. No “network error” for local data operations.

### 12.7 Accessibility and inclusion requirements for redesign [R]

- **Screen readers:** every interactive element has role, label, state/hint as needed; grouped cards don't read every decorative icon; modals trap/restore focus and announce title; toasts announced via accessibility live region (`accessibilityLiveRegion`/`AccessibilityInfo.announceForAccessibility`); chart has toggleable data table/summary; ad slots labeled “Advertisement” once and not confused with content; consent options clearly labeled with current selection.
- **Dynamic type:** allow font scaling; avoid fixed heights that clip; test at largest system font; if practical support `maxFontSizeMultiplier` only where layout truly requires with documented rationale.
- **Touch targets:** ≥44×44 dp for all controls including overflow, dismiss, ad close (if any), grade picker rows, scale row delete; spacing avoids accidental taps.
- **Contrast/color:** WCAG AA text contrast in light/dark for all tokens, ad labels, disabled states; color never sole conveyor of status (add icon/text).
- **Motion/haptics:** respect Reduce Motion; haptics respect system settings and app toggle; no flashing content.
- **Language/RTL:** UI English today; copy concise and translatable, avoid hardcoded concatenations; future Urdu/RTL support requires mirrored layouts and bidi-safe numeric formatting — out of scope for Part 2 but architecture should not block it.
- **Testing:** add automated a11y lint/tests and manual TalkBack + VoiceOver walkthrough on real devices; include ad/consent surfaces once implemented.

### 12.8 Copy and trust rewrite list [R]

Create a single source of truth for product claims (e.g., `src/content/claims.ts` or constants reviewed with legal): “offline-first,” “your GPA data stays on your device unless you share it,” “free, supported by ads,” third-party ad provider naming, privacy choices. Remove all categorical “no tracking / no third-party / no ads / 100% offline” strings from UI, README, store listing, legal docs, onboarding, support/share copy. Explain GPA calculations honestly: “Estimated using your selected grading scale; always verify with your university.”

### 12.9 Rollout guardrails for redesign [R]

- Sequence redesign **after** P0/P1 data fixes and ideally after SDK 58 base is stable, or split into small safe PRs with visual regression/snapshot or manual device evidence; do not combine whole-app visual overhaul with SDK migration in the same verification step.
- Preserve routes/deep links and user flows; no DB/settings key changes required for visual redesign.
- Introduce components behind existing APIs first, then swap screens; keep calculator logic untouched except scale-awareness fixes with tests.
- For each redesigned screen, define acceptance criteria (above), test light/dark, font scale, small/large phone, and core error/success paths, and capture before/after evidence in `docs/upgrade/` (without user data).
- Ads UI/consent design ships only with legal-approved copy and tested consent paths (Section 11).

---

## 13. Performance recommendations

### 13.1 Current performance characteristics [C/A]

| Area | Observation | Assessment |
|---|---|---|
| Startup | Synchronous DB open + migration on first `getDb()` call inside `AppContext` load effect; settings AsyncStorage read awaited before `ready`; four Inter fonts loaded via `useAppFonts`; splash held until both ready and fonts loaded (`app/_layout.tsx:22-28`, `AppContext.tsx:92-105`) | Simple and correct. Cold-start cost dominated by JS bundle load, font loading, AsyncStorage read, DB open/migrations. No baseline timings measured in Part 1 (no build run) → [A] |
| State updates | Every mutation reloads all 4 tables (`reload` -> 4 `SELECT`), then `useMemo` recomputes summaries for all state (filtering by active degree) | Fine at small scale (tens of semesters), but O(total data) per write and O(all degrees' semesters) filtering cost; unnecessary re-renders of all context consumers on unrelated changes |
| Lists | Home uses `FlatList`; Trends uses `ScrollView` mapping all semesters; semester detail list virtualization [A] unverified | Trends can lag with very large histories; Home likely fine |
| Charts | Custom SVG redrawn on every context change; no memoization details verified [A] | Fine for <20 semesters; avoid recompute on unrelated settings/haptics updates |
| DB queries | Primary-key lookups and indexed `(degree_id, sort_order)`, `(semester_id, sort_order)`; full reload scans; synchronous on JS thread | Local queries fast; restore/migration runs a transaction synchronously and could jank UI for large data; [A] measure |
| Export | Builds full HTML string, writes cache file, invokes native print/share (`export.ts`) | On-demand; PDF generation is native and may take seconds; needs loading feedback; cleanup absent → disk accumulation |
| Ads (future) | Not implemented | Main risks: SDK initialization on startup, native view cost, network/battery retries. Must be lazy, non-blocking, capped |
| Memory | SQLite single connection; retained context arrays; cached files; no known leaks; Unity Ads will add native memory | [A] Measure release-mode memory before/after SDK 58 and ads spike |

### 13.2 Performance budgets and measurement plan [R]

Because no app build was run in Part 1, define budgets in Part 2 and record them in the upgrade evidence log (release builds, physical mid-range Android device, plus emulator for parity):

| Metric | Target / guardrail | How to measure |
|---|---|---|
| Cold start (TTI after splash hidden, Home interactive) | Establish SDK 54 baseline; SDK 58 must not regress more than ~15% without justification; ads must not add >300 ms (ideally initialization after first frame or idle) | `adb shell am start -W` multiple cold runs, plus manual stopwatch/screen recording and Android Studio Profiler / Perfetto as available; measure both with/without ads build flag |
| Warm resume | No repeat DB migration; ≤ baseline + noise; ad init never blocks | `am start -W`, logs around `ready` |
| Screen navigation | <100–150 ms perceived transition (native stack handles animation); no synchronous work >16 ms on JS thread during mount | React DevTools / Flipper/Perfetto traces; log `reload` durations in dev |
| DB reload after a write | p95 < ~20 ms for 5 degrees / 100 semesters / 3000 courses (test fixture) | Dev instrumentation around `getAll*` and write queue; benchmark on device |
| Restore/migration | 10k courses restore < 1–2 s target (avoid ANR; if higher, batch/show progress or move off UI with care for single connection) | Instrument DB transaction duration; test large fixture |
| Trends render | Smooth scroll for 20 semesters; chart render < 16 ms JS budget after memoization | Perfetto/React Profiler; reduce eager render with FlatList if needed |
| Memory | No unbounded growth after navigating screens/ads; release memory delta with Unity module documented | `adb shell dumpsys meminfo`, leak checks in spike |
| App size | Record SDK 54 → 58 delta; Unity Ads AAR size delta recorded in spike (expected several MB; owner accepts tradeoff) | Compare APK/AAB sizes from release builds; inspect `bundletool`/unzip |
| Battery/network (ads) | No retry storms offline; no background ad requests; bounded requests per session per caps | Network inspector/logs in device tests; offline/background scenarios |

### 13.3 Concrete optimizations (priority order) [R]

1. **Do not optimize blind.** First add dev-only timing around startup milestones, `reload`, migrations/restores, and export; record release baseline on SDK 54 and after each SDK step. Remove or guard logs for production.
2. **Make ads non-blocking (when added):** initialize after first frame/interaction and only after consent resolved; lazy-load native module? JS import is static for Expo modules but native init deferred; never await ad init in `AppContext` readiness; preload interstitial only when caps allow and screen is idle; cancel/clear on background; backoff offline.
3. **Reduce over-rendering:** split context into stable actions vs data slices or add selector hooks/`useMemo` at screen level; memoize `TrendChart` data/props; avoid recomputing semester summaries for inactive degrees on every mutation (precompute maps per degree). Keep changes incremental with tests; don't introduce a state library casually.
4. **DB reload scope:** replace four full-table reloads with targeted refresh or incremental state updates where safe later; if retaining full reload, measure and set a threshold. Keep serialized writes and transactions.
5. **List virtualization:** switch Trends history to `FlatList` (or SectionList) as part of redesign; ensure keyExtractor stable IDs; Home semester list keep `FlatList` with `getItemLayout` only if measured; avoid inline anonymous renderers where it matters.
6. **Asset/font loading:** subset/retain only used Inter weights (400/500/600/700) if bundle allows; font loading gating is intentional, keep splash until loaded, verify no duplicate fonts; avoid loading unused assets.
7. **File export hygiene:** migrate to new `expo-file-system` APIs, write once, share, then delete older files in cache after share (respect share sheet needing file during callback; clean previous temp files on next launch/mount); avoid unbounded cache growth.
8. **Release-mode validation:** R8 default on SDK 58 reduces size; verify no runtime reflection issues in app or Unity module; don't disable R8.
9. **Synchronous DB caution:** keep schema small, indexed; don't add per-render DB queries; ad config/consent reads are async and cached in memory; migration only once per process.
10. **Measure after SDK changes:** Hermes v1/RN 0.88 may change startup/memory; use seen regressions in SDK 55–57 line (fixed in patches) as reason to pin patched SDK releases and compare numbers each step.

### 13.4 Anti-patterns to avoid [R]

- Putting Unity Ads initialization inside `AppContext` load or synchronously on app start.
- Wrapping core actions (save, export, restore) in “wait for ad” flows.
- Repeatedly retrying ad loads in a tight loop when offline/no-fill.
- Introducing a global state library or DB rewrite in the same phase as SDK migration.
- Adding dependencies for tiny utilities (e.g., debounce/date formatting) without bundle/perf review; no new analytics/network libraries.
- Using `ScrollView` for unbounded lists, or recreating heavy SVG/HTML/PDF strings during typing without need.

---

## 14. Security findings

### 14.1 Threat model and scope [C/R]

PakiGPA stores academic records locally (degree/semester/course names, grades, credits, settings) on a student's phone; no accounts, no server, no cloud sync. Assets to protect: integrity and confidentiality of academic data, integrity of calculated GPA, user's ability to back up/restore, and (once ads ship) consent/privacy state and user trust. Threat actors: someone with physical/backup access to the unlocked device, malicious backup file (import path), repackaged/backdoored APK, untrusted external apps receiving shared files, network attackers (once ad SDK traffic exists), and careless mistakes/data loss. This is not a high-secret app, but backups and correctness are sensitive.

### 14.2 Findings table [C]

| ID | Severity | Finding | Evidence | Recommendation |
|---|---|---|---|---|
| S-01 | **P1** (privacy/quality) | **Exported backups contain the complete academic dataset plus settings in plaintext JSON**, shared through Android share sheet to any app the user chooses; no warning/encryption/integrity checksum | `AppContext.tsx:388-400`; `export.ts` (shareBackupJson); `settings.tsx` restore flow | Clearly label backup as unencrypted personal data; warn before sharing; consider optional password-based encryption/checksum in future (owner/privacy decision); no automatic cloud upload |
| S-02 | **P2** | **Temp PDF/backup files written to cache are never cleaned** | `export.ts:88-124` | Migrate to SDK 58 FS API; delete old temp files after sharing callback/next launch; use app-private cache only; verify Android `FileProvider`/share URIs |
| S-03 | **P1** (integrity) | **Backup restore trusts and blindly inserts data with incomplete validation** (duplicate IDs, missing scale references, sort_order reset, schema limits partial) | `repositories.ts:488-529`; `AppContext.tsx:404-447`; `validation.ts:102-158` | Pre-validate full referential graph and IDs against schema; reject/repair safely before destructive wipe; transactional rollback; return errors; never partial-restore |
| S-04 | **P1** | **No pre-restore backup / irreversible whole-DB replace** | `restoreAll` wipe+insert; Settings Alert only | Automatic pre-restore safety backup (local, timestamped, excluded from normal restore list) or require explicit backup confirmation; strong copy quantifying data replacement |
| S-05 | **P2** | **Local data at rest is unencrypted** (SQLite/AsyncStorage/exported cache), protected only by OS app sandbox/device lock | `database.ts`, `settingsStore.ts`, `export.ts` | Accept for low-sensitivity academic data but document in privacy/security; rely on device encryption; consider optional app lock/biometric in future (owner decision); exclude sensitive files from Android auto-backup unless intended; verify `allowBackup`/data extraction rules |
| S-06 | **P2** | **Custom scale JSON is parsed without schema validation**, and malformed rows are returned as `GradingScale` with unchecked `GradeEntry[]`; invalid JSON makes the scale disappear silently | `repositories.ts:85-103` | Validate with Zod on read; quarantine invalid scale, surface warning, preserve backup round-trip of raw JSON; validate band ranges/duplicates/coverage on write |
| S-07 | **P2** | **Ignored write failures can mask integrity errors** (e.g., failed delete/update still reports success; wipe clears settings even if DB wipe fails) | `AppContext.tsx:216-385, 450-455`; `course/edit.tsx:111-123, 277-280` | Propagate result booleans/errors; only show success on committed writes; make clear-data and restore atomic with explicit failure UX |
| S-08 | **P2** | **Onboarding legal acknowledgment can be bypassed** via Skip; user proceeds with `legalAcknowledged` true | `onboarding.tsx:41-49, 273-286`; `AppContext.tsx:162-191` | Require explicit acknowledgment; never derive legal flags from Skip/timing; needed for ads/terms compliance |
| S-09 | **P2** | **Future ad SDK expands attack surface/network permissions and third-party data collection**; `android.permissions: []` is misleading once SDK merges permissions | Section 8/11; Unity docs | Isolate native module, minimal placements, inspect merged manifest, pin SDK version 4.22.0, verify network security config/TLS, no user data to SDK, Data Safety disclosure, release R8 build, monitor SDK advisories; no Stats API key in client |
| S-10 | **P2** | **Outdated runtime/toolchain**: SDK 54/RN 0.81/React 19.1; known vulnerabilities fixed in newer RN/Expo/Android toolchain; CI/EAS failure means security patches not shipping | `package.json`; `build1_meta.json`; `.github/workflows/ci.yml` | Execute SDK 58 migration; keep lockfile, npm audit/`expo-doctor` checks; build reproducible releases; review CVEs at each step |
| S-11 | **P2** | **Build artifact leakage in repo**: `build1_log.gz` (corrupt) and `log_url.txt` (expired signed Google Storage URL) committed | `build1_meta.json`, `log_url.txt` | Remove from repo in Part 2 if authorized; rotate/avoid signing URLs in source; ensure no EAS tokens/keystores in repo (none observed [A]); use EAS secrets/CI secrets |
| S-12 | **P3** | **Deep link scheme `pakigpa` custom (unverified host/path handling)**; malicious app could invoke routes; no ads must be triggerable via link | `app.json` scheme; no linking config seen [A] | Verify Router deep-link behavior; never open consent/ads/restore via deep link; if universal links added later validate inputs; no sensitive tokens in URLs |
| S-13 | **P2** | **SQL construction and input handling** — repository queries appeared parameterized in reviewed slices [A], but not exhaustively verified; dynamic values should never be interpolated | `src/lib/repositories.ts` | Add review/test pass confirming all SQL uses bound parameters; keep validation at boundaries; fuzz restore parser |
| S-14 | **P3** | **PDF/HTML export escaping only handles `& < >`** (not quotes; fine for text nodes but fragile if future attributes added) | `export.ts:13-18` | Centralize escaping for HTML context; avoid interpolating user data into attributes/styles; CSP-like local print HTML with no remote content |
| S-15 | **P3** | **No app-level auth/lock; device backups/auto-backup behavior not confirmed** | Not configured in app; [A] Android manifest auto-backup default | Decide with owner whether academic data warrants app lock; document Android backup behavior and exclude/include intentionally; never claim encryption |
| S-16 | **P3** | **No secrets found in reviewed app config/media**; `app.json` has no API keys; EAS project ID is public | `app.json`; `eas.json` | Keep it that way; never place Unity Stats key/keystore in repo; secret scanning in CI if infrastructure permits |
| S-17 | **P2** | **User-shared PDFs/backups leave app sandbox by design**; once shared, app cannot control recipient | Share sheet flows (`export.ts`; `settings.tsx`) | Pre-share confirmation/reminder about sensitive contents; avoid defaulting to public folders; use system share sheet only on explicit user action |

### 14.3 Positive security observations [C]

- No login/network backend means no server-side credential or session exposure; no remote API calls in current app source; no WebView embeds; no analytics SDK currently installed.
- `PRAGMA foreign_keys = ON` and transactions protect relational integrity for most writes; Zod validates boundaries on forms/backups (with noted restore gaps); DB access centralized; SQL queries reviewed appear bound [A].
- Settings validation falls back to defaults on malformed JSON rather than executing data; custom scale JSON parse catches exceptions (though validation is weak).
- App identity/EAS config contains no secrets observed; `ITSAppUsesNonExemptEncryption: false` is code-signing declaration (not a security control).

### 14.4 Security requirements for Part 2 [R]

1. Fix S-03/S-04/S-07/S-08 and add restore fuzz/malformed-backup tests; ensure success only on committed writes.
2. Migrate export to new FS API with cleanup and pre-share warning; test sharing to external apps; ensure no stale temp files remain.
3. Validate custom scales on read/write; preserve raw backup fields for round-trip.
4. Verify all SQL is parameterized and add injection-oriented restore/input tests.
5. Ads: complete the security/privacy gates in Sections 8–11 (manifest review, test mode guard, consent before init, no user data to SDK, release R8 test, pinned Unity version, Data Safety).
6. Document local-data-at-rest and backup handling accurately in Privacy Policy; confirm Android backup/data-extraction settings in prebuild; avoid “military-grade encryption” or “no data collection” claims.
7. Remove committed build artifacts/signed URL and keep secrets out of repo; rely on CI/EAS secrets if builds later run.
8. Consider (owner decision, not blocking) app lock/biometric and optional encrypted backups as future enhancements after core upgrade.

---

## 15. Testing and QA strategy

### 15.1 Current test reality [C]

| Check | Current result | What it covers / misses |
|---|---|---|
| `npm run typecheck` | PASS | Compile-time type safety only |
| `npx jest --ci` | PASS — 2 suites, 35 tests (~0.7 s) | `__tests__/unit/calculator.test.ts` and `__tests__/unit/validation.test.ts` only |
| `npm run audit` | FAIL — unused `expo-linking` | Static dependency/config hygiene check; fails before typecheck/tests in `npm run verify` |
| `npx expo-doctor` | PASS 18/18 | Project config vs installed package health at SDK 54 |
| Not present | — | DB/migration/repository tests, backup/restore fixtures, component/UI tests, navigation tests, a11y tests, Android native/ad module tests, E2E tests, performance benchmarks, CI release build verification |

No test currently would catch the P0 marks-edit data loss, duplicate-semester failure, restore order reset, ignored write results, or legal copy contradictions. Existing test counts in README (34) are stale vs actual 35.

### 15.2 Test strategy and pyramid [R]

**Layer 1 — Pure unit tests (fast, keep/expand):**
- Calculator: existing 35 tests + new cases for 5.0 scales, unresolved counts (once exposed), boundary rounding, zero credits, non-finite inputs, marks precedence, maximum points, `projectCgpa`/`requiredAverage` feasibility metadata.
- Validation: every schema boundary, backup normalization (legacy missing fields), duplicate/invalid IDs, custom scale bands, marks/grade modes, numeric parsing decimal comma, range edge cases.
- Pure helpers to extract: transcript HTML builder (snapshot/string assertions for escaping and scale display), ad frequency policy/eligibility state machine (pure functions with fake clock), scale resolution, formatting.

**Layer 2 — Data layer with real SQLite fixtures (highest priority gap):**
- Use Expo SQLite test utilities/mocks or a Node SQLite-compatible harness matched to actual SQL; **never touch real user DB**. Test migrations from v1 fixture, idempotent v2/v3, user_version, FK pragmas/cascades, repository CRUD, write queue serialization/failure propagation, duplicate semester new IDs, delete result booleans, custom scale reference checks.
- Round-trip backup tests with exact fixture JSON: export → validate → restore into empty DB → deep equality including `sort_order`, IDs, timestamps, settings, `grades_json`; legacy v1 fixtures missing `totalCredits`/`targetCgpa`/`lastBackupAt`; malformed graph fixtures reject/repair without partial wipe.
- Large fixture performance smoke: 2 degrees, 20 semesters, 500 courses restore/reload timing logged.

**Layer 3 — Component / integration tests (React Native Testing Library or equivalent; not installed yet — add in Part 2 if approved):**
- Forms: Course editor opens marks course in marks mode, switching mode behavior, invalid inputs block save, error preserved, save failure keeps modal open, success only after repository success.
- Home/semester/degrees/scales/planner/settings screens with mocked repositories/context: empty/loading/partial/error/success states, duplicate semester feedback, scale-aware ring/chart/PDF output props, delete confirmation, restore preview/errors, onboarding Skip vs acknowledgment.
- Accessibility props and labels assertions (role/label/state, modal announcement), dynamic type layout smoke where feasible (screenshots or layout tests).
- Navigation smoke using Expo Router testing utilities (SDK 58 uses async `renderRouter`) for onboarding redirect, tabs, semester/course flows, legal routes.

**Layer 4 — Native / build / device tests (manual + scripted where practical):**
- Android build matrix: debug and **release minified** builds at each SDK step; install-update data preservation test from SDK 54; clean install; emulator + one physical mid-range device; Android versions covering min supported (check SDK 58 default min) through latest available (e.g., 10/11, 13/14/15+ as devices available); portrait, edge-to-edge gesture/3-button nav, cutouts, keyboard.
- Device smoke script (documented checklist with pass/fail and evidence without personal data): onboarding all paths; create 2 degrees with different scales incl. custom 5.0; create semesters/courses in grade/marks/both/neither modes; edit marks-only course and verify preservation; duplicate/reorder/delete semester; course reorder if added; planner what-if & target at boundaries/impossible; trends with empty/partial/full; PDF export & open shared file; backup → clear → restore (including legacy backup fixture via file); theme switch/system; haptics on/off; TalkBack/VoiceOver basic walk; dynamic type large; rotate/keyboard if supported; airplane mode offline behavior; error-path simulations.
- **After Unity spike:** test-mode debug and release (live/test flag verified), banner load/show/failure/unmount lifecycle, interstitial load/show/close/expiry/cooldown, no-fill, airplane mode, background/foreground, no ads before consent/no-ad zones, frequency caps with fake/real clock, consent granted/denied/non-behavioral/child flows, Activity leak/navigation loops, cold-start/size/memory deltas, R8 release build with Unity rules. Never rely on production live ads in testing; use test mode.
- **Policy QA:** verify every claim in Privacy/Terms/onboarding/README/store listing against behavior; Data Safety/AD_ID/audience declarations reviewed; merged manifest permissions inspected; no ad SDK in first-run/legal/consent flows.

### 15.3 Test automation & CI improvements [R]

- Make CI run `npm run verify` (audit + typecheck + tests) after fixing `expo-linking`; add `npx expo-doctor` check; add secret scanning/build artifact checks; use supported Node (22 LTS line per SDK 58 docs).
- Add coverage reporting threshold focused on calculator/validation/repositories/backup/ad policy (do not chase blanket 100%); ensure new DB/backup tests run without native device where feasible; keep native builds in EAS preview/internal job or separate release pipeline.
- Add deterministic test fixtures under `__tests__/fixtures/` (fake data only); scripts to open fixture DB copies; never commit real user data or signed URLs.
- Run tests at **each SDK step** plus after each bug-fix batch; attach results to upgrade evidence log (command, date, SDK, pass/fail, device/build info). Treat “not run” as not passed; no claims without evidence.
- Manual QA sign-off template per candidate build: core flows, data preservation, backup compatibility, ads/consent (when applicable), policy copy, accessibility. Owner/legal sign-off recorded before enabling production ads.

### 15.4 Definition of Done for Part 2 quality gates [R]

1. All P0/P1 findings closed with tests: course edit preservation, duplicate semester, restore fidelity/validation, write-result propagation everywhere, scale deletion protection/reassignment, wipe atomicity, onboarding acknowledgment, red audit/CI/EAS baseline, scale-aware math/UI/PDF.
2. SDK 58 release build (R8) succeeds and runs; update-over-SDK-54 data test passes; backup/restore legacy fixtures pass; `expo-doctor` clean; `npm run verify` green.
3. Ads (if owner approves enabling): spike complete and documented; test-mode validation; consent gating verified across flows; Data Safety/legal/store docs approved and updated; conservative caps implemented; no ads in prohibited zones; offline fallback proven; kill switch/build flag works.
4. Accessibility and visual QA checklist passed on device for redesigned screens; performance baseline and deltas recorded.
5. Final audit/verification report with actual command outputs and known limitations; no unexecuted claims.

---

## 16. Migration and release sequence

### 16.1 Sequence overview [R]

```
Phase 0  Baseline stabilization on SDK 54  ──►  gate: bugs fixed, tests added, verify green, EAS build reproducible
Phase 1  Incremental SDK ladder 54→55→56→57→58 ──► gate at every step: prebuild + preview build + device smoke + DB-update test
Phase 2  Post-SDK technical cleanup     ──►  gate: FS new API, dead code/deps, docs, perf baseline, R8 release green
Phase 3  UI/UX redesign in slices       ──►  gate per slice: a11y/visual/functional checks; no DB/key changes
Phase 4  Unity Ads spike (isolated)     ──►  go/no-go gate by owner (P1 compatibility proven in debug + minified release)
Phase 5  Ads implementation + consent/legal/policy build-out (only if GO) ──► approval gate by owner/legal
Phase 6  Release readiness & staged rollout ──► internal → closed → staged production (only with explicit owner authorization)
Fallback  If Unity spike fails or decisions delayed: ship Phases 0–3 without ads; ads re-planned separately
```

**Hard rule:** no production Play submission, no live ads, and no legal claim changes happen inside Part 1. Any transition between phases requires the exit gate evidence; if a gate fails, stop and fix in place—do not carry a red gate into the next SDK step.

### 16.2 Stage gates and rollback points [R]

| Stage | Entry criteria | Work | Exit gate (evidence recorded) | Rollback |
|---|---|---|---|---|
| **0. Baseline stabilization** | Part 2 authorized; owner decisions needed for release scope recorded (D-07 etc.) | Fix P0/P1 code/data defects on SDK 54, add DB/backup tests, green `npm run verify`, update CI Node, diagnose/repair EAS install failure, reproducible preview Android build; optional maintenance build if approved | Audit 0 issues; typecheck + Jest (expanded) pass; expo-doctor clean; preview build installs; baseline smoke + SQLite fixture passes; EAS failure root cause fixed/documented | Stay on SDK 54; revert individual fixes if needed (no schema changes yet) |
| **1a. SDK 55** | Stage 0 gate green; branch created; Node supported | `expo install --fix` to 55 line; remove `edgeToEdgeEnabled`; splash plugin config; fix legacy-arch/type errors; prebuild; test | `expo-doctor`; typecheck/tests; preview debug build device smoke; edge-to-edge checks; update-over-SDK54 DB test passes; perf sanity recorded | Revert branch to SDK 54 baseline |
| **1b. SDK 56** | 1a gate green | Upgrade to 56 line; Hermes v1 verification; FS API migration plan/start (`export.ts`); TS 6 alignment; prebuild/build/test | Same gates + export/import/share functional test; startup/memory sanity; no worklets crash | Revert to SDK 55 branch |
| **1c. SDK 57** | 1b gate green | Upgrade to 57 line; pin `expo@57.0.17+` per known fixes; dependency alignment; Router adjustments; prebuild/build/test | Same gates + navigation/data/export smoke; `expo-doctor`; release build sanity | Revert to SDK 56 branch |
| **1d. SDK 58** | 1c gate green | Upgrade to 58 line (`expo@58.1.5`, RN 0.88.2, React 19.3.0); Strict TS/API fixes; new FS API finalized; Router 58 test adjustments; remove legacy opt-outs; prebuild/build debug + **R8 release**; performance baseline | `npm run verify`; `expo-doctor`; updated DB/backup tests; **minified release build** runs full smoke; update-over-SDK54 data test passes; no legacy FS import; baseline perf/size recorded; device matrix incl. edge-to-edge/TalkBack basic | Revert to SDK 57 branch; do not release broken bundle |
| **2. Post-SDK cleanup** | SDK 58 release build green | Remove dead code/duplicate helpers (`advanced.ts`, `calculatorHelpers` as appropriate, unused `Skeleton`/deps after audit), update README/architecture docs, clean repo artifacts, finalize unit/DB coverage, verify audit clean | `npm run verify` green; `expo-doctor`; smaller/cleaner dependency graph; docs accurate except ads/legal claims pending Phase 5 | Revert individual cleanup commits |
| **3. UI/UX redesign** | Phase 2 gate; design blueprint accepted; copy/legal approvals available for surfaces that mention ads | Implement scale-aware components (ring/chart/PDF/planner), feedback/states/validation, navigation/cards, screen slices; add component/a11y tests; keep ad slots as disabled placeholders/no-op | Per-slice acceptance criteria (Section 12.5); scale-aware 4.0/5.0 tests; error/success/empty/undo behavior verified; a11y + light/dark + dynamic-type device pass; no regression in DB/backup tests | Revert screen slices independently; keep UI behind small commits |
| **4. Unity Ads spike** | SDK 58 base proven; owner approval to spend effort; test Game ID/placements available | Isolated branch: minimal local Expo Module with `unity-ads:4.22.0`; test-mode init/banner/interstitial; debug + minified release; manifest/R8/offline/consent-API verification; perf/size delta | Spike report answering U-01…U-13; test ads render/show on device; minified release works; offline/no-fill graceful; owner **go/no-go decision** recorded | Abandon spike branch; ads disabled; no impact on main upgrade |
| **5. Ads build-out (GO only)** | Spike GO; owner decisions D-02…D-06, D-08, D-10 recorded; legal counsel engaged | Implement Android-only module + config plugin, TS coordinator/provider/frequency store/eligibility, test-mode gate, consent storage/order; add banner slots/interstitial eligibility; choose/integrate approved CMP or custom flow; rewrite legal docs, onboarding disclosure, Settings privacy, store listing/Data Safety; host privacy URL; policy QA | Consent matrix tests (granted/denied/non-behavioral/child if applicable, restart, restore doesn't import consent); no ads before consent/no-ad zones; frequency cap tests; offline tests; debug test ads & release config verified; minified release; merged manifest/permissions reviewed; policy docs/Data Safety/legal sign-off recorded; no stale claims anywhere | Feature flag off disables ads; if policy issue, hold release and disable via new build; fallback no-ads launch |
| **6. Release readiness** | Phase 5 gate (or no-ads fallback gate from Phase 3) | EAS production build (AAB), internal testing, closed testing via Play if available, device matrix QA, store listing update, Data Safety/AD_ID/audience submissions, crash monitoring plan, staged rollout plan | Owner release sign-off; all QA/policy/security/a11y checklists passed; store assets truthful; rollback/hotfix path ready | Halt rollout/Play staged rollout; ship hotfix or disable ads flag in next build |
| **7. Staged rollout** | Owner explicitly authorizes production submission | Play staged rollout (e.g., 5% → 20% → 50% → 100% with pauses; exact plan owner/Play constraints), monitor crashes/ANRs/feedback, verify ad behavior/consent | Metrics/no critical issues at each stage; rollback threshold defined | Halt staged rollout in Play Console; hotfix; if ads-related, disable ads in next build |

### 16.3 Release sequencing rules specific to this project [C/R]

- **Never ship ads on top of unfixed baseline bugs.** Fixing marks-mode data loss, duplicate semester, restore integrity and failure reporting before SDK migration gives a trustworthy baseline; shipping ads on broken data flows would compound trust damage and make triage impossible.
- **Do not combine SDK 58, whole-app redesign, and Unity Ads in one unverified change set.** They have different rollback semantics (binary revert vs visual slice vs feature flag/native module) and must remain separately verifiable. At most, UI **slots** for ads can exist disabled; actual SDK integration stays on its own branch until the SDK 58 base is proven.
- **Versioning:** keep app identity `com.hamzapowerplayer.pakigpa`, EAS project ID unchanged. Android `versionCode` must increase for every Play upload (currently 3; Part 2 owner/CI manages bumps); do not bump/reuse incorrectly. No DB version tied to app version.
- **No forced upgrade / no Play submission in Part 1.** If a maintenance SDK 54 release is made (D-07), it must still pass the same store policy review (ads not yet present unless Phase 5 is also complete).
- **Fallback path:** if Unity spike says NO-GO, or owner/legal decisions are delayed, the SDK 58 + bug fixes + UI redesign release proceeds **without ads** (feature flag off, module not shipped/disabled), keeping truthful no-ads claims until ads are actually introduced. If ads feature is compiled but disabled, copy must not claim “no ads included”; legal/product wording must match binary contents and network/SDK presence—this requires care and is an owner/legal decision. Simplest fallback: ship build without Unity module at all.

---

## 17. Risk register with severity

Severity definitions: **P0 Critical** (data loss, legal misrepresentation, release blocker), **P1 High** (major functionality/compliance/release risk), **P2 Medium**, **P3 Low**. Likelihood: H/M/L. Existing confirmed defects are marked **(confirmed)**; forward-looking risks are `(A)` or derived from verified dependencies.

| ID | Severity | Likelihood | Risk | Evidence / basis | Mitigation / owner |
|---|---|---|---|---|---|
| **R-01** | **P0** | H (confirmed) | Marks-only course loses marks/grade on edit → wrong GPA, silent data loss | `course/edit.tsx:45, 80-114` | Phase 0 step 5 fix + tests; do not ship until closed |
| **R-02** | **P0** | H (confirmed existence; latent until ads) | Shipping Unity Ads while app/docs/store claim “no ads/no tracking/no third parties/100% offline” → Play User Data/Ads/Data Safety misrepresentation, user trust damage, removal risk | `documents.ts:94-130`; onboarding/Settings/README/STORE_LISTING evidence | Phase 5 full legal/copy/store/Data Safety rewrite with legal sign-off; block ads if not approved; global claim audit |
| **R-03** | **P0** | M (confirmed defects; migration adds risk) | DB/restore corruption or legacy backup loss (order reset, duplicates, scale refs, partial wipe, migration failure) | `repositories.ts:488-529`; `AppContext.tsx:404-447`; `database.ts` mechanics | Phase 0 tests + fixes; freeze v1/v2; fixture old DB/backups; pre-restore safety copy; transactional migrations; no destructive schema changes |
| **R-04** | **P1** | M | SDK 55–58 incremental upgrade breaks build/runtime (New Arch only, Hermes v1, Router changes, Strict TS, R8, edge-to-edge) | Verified SDK 55–58 docs/changelogs; current SDK 54 code | Step ladder with full gate each step; align via `expo install --fix`; pin patched SDK releases; device smoke; revert branch per step |
| **R-05** | **P1** | M (unproven) | Unity Ads 4.22.0 incompatible with SDK 58 toolchain (AGP 9.2.1 / Kotlin 2.2 / R8 / Expo Modules 2.0 / banner view) | Unity docs Kotlin 2.1.x & AGP ≤9; SDK 58 Kotlin 2.2/AGP 9.2.1/R8; no maintained wrapper | Mandatory isolated spike U-01…U-13; minified release test; go/no-go owner gate; fallback no-ads release |
| **R-06** | **P1** | M | Consent implementation flawed/incomplete (Unity no UI; no CMP chosen; ordering, EEA/UK/CCPA, under-18/children) → GDPR/Play enforcement, ads disabled/removed | Unity consent docs; Google Play User Data/Data Safety/Ads/Families policies | Owner picks CMP/counsel (D-03/D-04); consent before init; store consent separately from backups; test consent matrices & restart; legal review before enabling ads |
| **R-07** | **P1** | M | Audience/children classification wrong (app used by under-18/under-13; Terms acknowledges under-18; under-13 statement; no age gate) → Families/COPPA violations, non-certified SDK use, personalized ads to children | `documents.ts:17,126`; Google Play Families policy; Unity child-data laws | Owner audience decision (D-03); for 13+ option require clear Terms/onboarding/Play declarations and still handle under-18 privacy; if mixed/children option implement neutral age screen + non-behavioral flags + Families-certified SDK; legal review; fallback no ads |
| **R-08** | **P1** | M | Data Safety / Advertising ID / permissions declarations mismatch merged manifest or SDK behavior → Play rejection/enforcement; `android.permissions: []` misleading after SDK merge | `app.json:31`; Unity disclosures; Play Data safety/AD_ID policies | Inspect merged manifest in spike; complete Data Safety/AD_ID/audience in Play Console; document permission additions; re-verify after any SDK bump; no “no data collected” claims |
| **R-09** | **P1** | H (confirmed) | Release pipeline unreliable: audit fails, verify red, CI Node 20 unsupported, last EAS production build errored in install deps with corrupt log | `npm run audit`; `.github/workflows/ci.yml:16`; `build1_meta.json`; `build1_log.gz` | Phase 0 fix audit/CI, diagnose EAS failure with fresh logs/credentials; require green preview build before SDK ladder; pin Node supported version |
| **R-10** | **P1** | M | Reanimated/worklets mismatch or Hermes v1 regressions crash/startup issues | npm metadata reanimated 4.7.1 peers RN 0.86–0.88/worklets 0.13.x; SDK 55–57 known Hermes/worklets issues fixed in `expo@57.0.17+` | Use `expo install --fix`; align pair; pin patched SDK; test release builds each step; smoke modal/tab transitions & startup |
| **R-11** | **P1** | M | `expo-file-system/legacy` removal/behavior change breaks PDF/backup export/restore | `export.ts:3` using legacy | Migrate to SDK 58 `File`/`Paths` APIs in SDK 56–58 window; add export/restore/share tests; cleanup temp files; device test |
| **R-12** | **P1** | M | Minified release (R8 default SDK 58) exposes reflection/keep-rule issue in app or Unity SDK | SDK 58 R8 default; Unity 4.20+ keep rules but unproven with AGP 9 | Always test minified release at SDK 58 and in ads spike; don't ship only debug-tested builds; add app rules only if evidence requires |
| **R-13** | **P1** | M | Missing access/latency for EAS logs/credentials and Play Console submissions delays stages | Only corrupt build log supplied; no owner decisions recorded | Early owner engagement (D-xx); request fresh EAS build logs/access, Play Console privacy/Data Safety ownership, Unity dashboard if needed (no Stats API key required); parallelize non-blocked work |
| **R-14** | **P1** | M | Stricter restore/backup validation rejects legitimate old backups (fields, 5.0 points, missing optional fields) | Old compatibility inferred from code only; no fixture tests | Preserve v1 acceptance; build legacy fixtures before tightening; test fixtures; repair deterministically or explicit failure without wipe; do not break old backups |
| **R-15** | **P2** | M | Performance/startup/memory/size regression from SDK 58 + Unity SDK | No baseline; ads SDK adds native weight/network init | Measure baseline at each stage; lazy non-blocking ad init; perf budgets (Section 13); record size delta; owner accepts ads size tradeoff |
| **R-16** | **P2** | M | Ad placement harms UX/retention or triggers policy complaints (accidental clicks, interruptions, first-run) | Current app no-ads, clean UX; aggressive ads would be a sharp change | Conservative v1 banner-only posture, interstitial disabled by default/owner decision, no-ad zones, caps, clear labels, no dark patterns; QA on device; kill switch |
| **R-17** | **P2** | M | Scale changes silently alter existing GPAs (custom scale deletion, built-in table edits, rounding changes) | `resolveScale` fallback HEC; scale-agnostic UI; rounding policy implicit | Guard/reassign scale deletion; version built-in scale updates via migration/new IDs; pin rounding with tests; surface scale name/max in UI/PDF |
| **R-18** | **P2** | M | Accessibility regressions or unverified a11y (screen reader/dynamic type/focus, ad controls) → quality/store risk | No a11y tests; README notes real-device gap | A11y acceptance criteria per slice; automated lint + TalkBack/VoiceOver pass; test 200% font, contrast; accessible ad/consent controls |
| **R-19** | **P2** | M | Restoration/merge semantics surprise users or owner; restoring settings/consent inadvertently | Whole-DB replace, settings included; no pre-restore copy; future consent storage | Owner decides restore scope/settings/consent handling (D-10); automatic pre-restore backup; preserve v1 compatibility; never restore ad consent/preferences |
| **R-20** | **P2** | L/M | Secret/build artifact leakage (expired signed EAS URL in repo, future keystore/API keys) | `log_url.txt`; no secrets found in reviewed configs [A] | Remove artifacts from repo in Part 2; use EAS/CI secrets; secret scan; never place Stats key (none provided) or keystore in source |
| **R-21** | **P2** | M | Scope creep: jumping to SDK 59 beta, rewriting DB/state stack, adding analytics/other ad networks, or bundling everything → schedule/instability | Brief explicitly fixes SDK 58/no beta/no Stats key/Android-only/no rewarded | Enforce scope gates; owner decisions D-01/D-11; separate future phases; stop after Part 2 scope |
| **R-22** | **P2** | M | Play target-SDK/technical requirements or policy changes during multi-week upgrade (2026 requirements) | Not audited against current Play target API requirement [A] | Before release verify current Play target API level/Data Safety/ads policy and EAS SDK 58 output; choose compile/target accordingly (SDK 58 supports AGP 9); owner/CI sign-off |
| **R-23** | **P2** | L/M | iOS build collateral breakage while ads Android-only and iOS still configured in app.json | `supportsTablet`, iOS bundle ID/buildNumber present; SDK 56 iOS 16.4; no iOS build evidence | Clarify iOS release scope (D-08); if maintained, run iOS build/smoke after SDK steps; ensure ads module is Android-only/no-op on iOS |
| **R-24** | **P3** | M | Test coverage overconfidence / flaky mocks not exercising native SQLite or Unity callbacks | Only 35 unit tests now; mocks can diverge | Use real SQLite fixtures/harness where possible; device smoke for native; contract tests for ad module; treat unrun tests as failure; evidence log |
| **R-25** | **P3** | L | Dead code/docs drift misleads future work (`react-native-chart-kit` mentions, test count 34 vs 35, course reorder claim, unused helpers) | README; audit evidence | Phase 2 cleanup and doc updates; CI/checklist for docs; remove unused code under tests |

**Top risks requiring owner attention before/at start of Part 2:** R-02/R-06/R-07/R-08 (ads/privacy/audience cluster), R-05 (Unity toolchain), R-09/R-13 (pipeline/access), R-03/R-14 (data/legacy backups). These map directly to the decision blockers in Section 18.

---

## 18. Unresolved questions requiring owner decisions

The following are **owner/legal/product decisions**, not engineering guesses. Each is a blocker for the specific downstream work noted; non-dependent work can proceed while decisions are pending. Recommended defaults are shown for convenience; owner may choose otherwise.

| ID | Decision needed | Options / considerations | Recommended default | Blocks |
|---|---|---|---|---|
| **D-01** | Confirm SDK target and no-prerelease policy | Target Expo SDK 58 stable only; SDK 59 `next` is not authorized | **SDK 58 stable**; no SDK 59 without new decision | SDK ladder planning; dependency lock decisions |
| **D-02** | Ads go/no-go after native spike (and acceptable fallback) | Go only if Unity 4.22.0 + SDK 58 debug/minified build + consent/test-mode behavior proven; otherwise ship SDK 58 without ads | Proceed with spike; **do not enable ads if spike fails**; ship no-ads update and re-plan | Phase 4/5; release composition |
| **D-03** | Target audience / children's policy (Play content rating, Families, age screen) | (A) 13+ general student audience (no Families program; handle under-18 lawfully per counsel); (B) mixed audience incl. under-13 → neutral age screen, Families certified SDK, non-personalized only (more legal/product burden); (C) no ads until audience/legal resolved | **Option A (13+)** with legal review, unless owner explicitly wants under-13 users; never personalized ads to children | Consent/CMP design, onboarding/age gate, Play audience/Families declarations, privacy policy, Unity configuration (`setNonBehavioral` etc.) |
| **D-04** | Consent mechanism/CMP and legal counsel sign-off | Choose Google-certified UMP-style CMP vs another IAB TCF/CCPA-capable CMP vs custom consent; confirm supported Unity signals/TCF, EEA/UK/Swiss/California scope; legal counsel engagement | Select a compliant CMP with counsel; **no ads in regulated regions until consent flow implemented and approved**; do not use forced consent walls | Privacy/consent implementation, ad init ordering, Settings ad privacy UI, legal docs |
| **D-05** | Ad launch posture, placements, frequency caps, first-session policy | Recommendation: v1 banner-only in limited non-critical slots (e.g., Home below content), interstitial **disabled by default** until reviewed; caps in Section 10.3; owner may enable interstitial under caps; never rewarded/app-open; no ads in no-ad zones | Conservative Section 10 defaults; banner only at launch; interstitial only after explicit owner opt-in and UX review | Ad UI slots, coordinator caps, revenue expectations, store “Contains ads” (either way ads present) |
| **D-06** | Legal document approval, hosted Privacy Policy URL, privacy contact/entity details, effective date | Need approved Privacy/Terms text, public hosted URLs for Play listing, privacy contact (existing support contact verify), effective date/version, governing law/entity details, data deletion process | Engage counsel; host privacy policy at stable public URL; use new effective date (not hard-coded 28 Aug 2026); include Unity disclosures | Phase 5 legal/copy/Play submissions; ads launch |
| **D-07** | Whether to ship a bug-fix maintenance release on SDK 54 before migration | (A) Ship SDK 54 maintenance release with P0/P1 fixes + truthful no-ads copy after tests/EAS repair; (B) go straight to SDK 58 then release | Owner choice; if Play/users need urgent fix for marks data loss, **A** may reduce risk, but requires working EAS build; otherwise B after gates | Release scheduling; EAS/Play uploads; versionCode sequencing |
| **D-08** | iOS release scope while ads are Android-only | Is iOS still shipped/maintained during/after this upgrade, or Android-focused? Ads must not add iOS config either way | Confirm explicitly; if iOS maintained, include iOS builds in SDK gates; **never add iOS ad config** | SDK verification matrix, app.json iOS config, release plan |
| **D-09** | Whether to remove committed EAS artifacts/log URL and who owns EAS/Play/Unity access | Remove `log_url.txt`, corrupt `build1_log.gz`/metadata from repo or keep in external evidence; provide EAS logs/credentials as needed; Unity dashboard access if placement verification required (no Stats API key in scope) | Remove build artifacts from repo in Part 2; store sanitized meta externally; owner provides build logs/Play Console access | Phase 0 EAS diagnosis; repo cleanup; Play submissions |
| **D-10** | Restore semantics and what backups include | Preserve legacy v1 compatibility. Decide: replace-only (current) vs add merge/selective restore; whether settings (theme/haptics) should restore across devices; **ad consent/privacy state must never be restored as consent**; optional automatic pre-restore backup | Keep replace-only for Part 2 (minimal risk), add pre-restore safety copy/result reporting; exclude ad consent from backups; revisit merge later | Backup/restore implementation and tests; privacy design |
| **D-11** | Future analytics/Stats API/other networks | No Unity Stats API key, no analytics/CMP except consent, no other ad networks/mediation/rewarded/app-open in scope | **No** analytics/Stats API/other networks in Part 2; revisit only with separate privacy review | Ad module scope; Data Safety; privacy docs |
| **D-12** | Optional security enhancements (app lock, encrypted backups) and acceptance of ads SDK size/perf cost | Not required for baseline upgrade; encrypted backup UX/password recovery concerns; app lock can hurt accessibility/convenience | Defer unless owner prioritizes; document current at-rest trust model honestly; measure/accept Unity size delta before enabling | Post-upgrade roadmap; security/privacy wording |

**Decision-needed-before-work map:**

- **Before Phase 0 EAS diagnosis:** D-09 (access/artifacts), D-07 (release sequencing), D-08 (iOS matrix scope).
- **Before Phase 4/5 (ads):** D-02 (go/no-go gate), D-03, D-04, D-05, D-06, D-10 (consent/backup exclusion), D-11.
- **Anytime before release planning:** D-01, D-12.

---

## 19. Exact implementation order for Part 2

> **Authorization status:** Part 2 is **not authorized** by Part 1 and has not started. This is the proposed execution order once the owner authorizes Part 2. Steps are ordered to minimize risk: data safety and tests first, SDK migration on a green baseline, cleanup/redesign in slices, ads only after the SDK base and spike, and release only at the end. Do not reorder steps that have explicit dependencies without re-assessing risk.

### 19.1 Ordered work breakdown

| Order | Step | Depends on | Deliverable / exit criteria (evidence) |
|---|---|---|---|
| **1** | Record baseline and create working branch/worktree; capture checksums of lockfile/config; record test/typescript/audit/doctor outputs and sanitized EAS metadata in upgrade evidence log | Part 2 authorization | Baseline evidence file; no behavior change |
| **2** | Resolve baseline release gate: fix unused `expo-linking` audit failure (verify `expo-router` peer/autolinking need first; remove direct unused dep or justify/use it), switch CI to SDK-58-supported Node (22 LTS line), run `npm run verify` + `npx expo-doctor` | 1 | `npm run verify` exit 0; audit 0 issues; doctor clean; CI config updated |
| **3** | Diagnose historic EAS install-dependencies failure and establish a reproducible SDK 54 preview Android build using supported Node/npm and clean lockfile; capture fresh logs | 2; D-09 access | Green preview build or documented root cause + fix; installable APK; build evidence recorded |
| **4** | Add isolated DB + backup test infrastructure: test DB factory/in-memory or temp-file DB via `closeDbForTests()`, v1-only DB fixture, legacy schemaVersion 1 backup fixtures (missing `totalCredits`/`targetCgpa`/`lastBackupAt`), repository test harness, malformed backup matrix skeleton | 2, 3 | Tests run against isolated DB only; fixtures committed (fake data); existing tests still pass |
| **5** | Fix **P0 course-edit data loss**: initialize editor mode/fields from existing course, preserve marks-only and letter-only data on open/save, only clear opposing field on explicit user mode switch, unify numeric parsing/validation with Zod schema, only dismiss/show success after persisted write; add failing-first tests | 4 | Regression tests reproduce old bug and pass; manual device check for marks/letter/both/in-progress |
| **6** | Establish write-result contract and fix error reporting: repositories return accurate booleans/typed results (e.g., `deleteCourse` false if no row); AppContext mutations propagate success/failure instead of discarding; UI toasts/modals reflect actual results for course/semester/degree/scale mutations; add tests | 4, 5 | Tests for each mutation success/failure; no false success toasts; failed write keeps user input/context |
| **7** | Fix duplicate semester: generate fresh IDs for copied semester and its courses, copy `sort_order` correctly, verify affected-row counts, return result, UI toast success/error; test deep equality of copy excluding IDs/timestamps | 6 | Duplicate succeeds and creates independent copy; rollback/no partial data on simulated failure; tests pass |
| **8** | Harden restore/backup without changing v1 compatibility: pre-validate graph (duplicate degree IDs, orphan semesters/courses, custom-scale refs, schema/band limits), preserve `sort_order` on courses, return detailed `RestoreResult`, pre-restore safety backup, do not clear settings if DB wipe fails in `clearAllData`, preserve old backup normalization; add round-trip/malformed/legacy tests | 4, 6 | All Section 5.4 tests pass; legacy v1 backup restores; malformed backups fail safely with no partial wipe; clear-data atomicity verified |
| **9** | Scale integrity fixes: validate `custom_scales.grades_json` with Zod on read/write (safe quarantine/repair, preserve raw JSON in backups); block deleting a custom scale used by degrees or require explicit reassignment flow with UI impact preview; surface invalid scale data clearly; tests | 4, 6 | Used-scale deletion cannot silently change GPAs; malformed JSON handled; tests for resolver/deletion |
| **10** | Fix onboarding/legal gate and settings side effects: Skip must not set `legalAcknowledged`; require explicit acknowledgment at completion; move `saveSettings` side effects out of React state updater (persist in action/effect); add haptics/theme persistence tests | 4, 6 | Onboarding skip/ack tests; no double persistence; existing settings key/fields preserved |
| **11** | Calculator/domain correctness batch: expose `unresolvedCount` from summaries (without changing totals), make planning/target functions scale-aware with max points/feasibility metadata, centralize duplicate planner formula, remove render-time ref mutation; add unit tests for 5.0 scales, impossible targets, rounding; keep existing 35 tests passing (expanded suite) | 4 | Calculator/planner tests green; numeric results unchanged for existing 4.0 cases (pinned); new metadata correct |
| **12** | Add screen/component tests + remaining bug fixes for user-visible flows before migration: planner/target results/validation, semester edit empty-name validation, Home ring scale-awareness, PDF HTML builder extraction/tests (fix `/4.00`), trend chart data/axis function tests, `deleteCourse`/toast behaviors; run full suite | 5–11 | Component/logic tests covering found bugs pass; `npm run verify` green |
| **13** | Owner checkpoint: review fixes, tests, and D-07 decision (optional SDK 54 maintenance release); if approved, bump versionCode/build and stage SDK 54 release; otherwise proceed directly | 3, 12; D-07 | Owner decision recorded; optional SDK 54 build evidence |
| **14** | **SDK 54 → 55**: update `expo`/deps via `expo install`, run `expo install --fix`; remove obsolete `edgeToEdgeEnabled`; migrate splash config to `expo-splash-screen` plugin; fix type/build issues; prebuild; preview Android build; device smoke + edge-to-edge/inset checks; update-over-SDK54 data test (simulated install) | 13 (or 12 if no maintenance release), D-08 if iOS | Full SDK 55 gate from Section 16 passes; evidence recorded |
| **15** | **SDK 55 → 56**: align deps via Expo; Hermes v1 verification; TypeScript 6 alignment; start/finish `src/lib/export.ts` migration off `expo-file-system/legacy` to SDK 58-compatible `File`/`Paths` APIs (coordinate API availability at this SDK) with cleanup; verify PDF/backup export/import/share on device; smoke/update test | 14 | Full SDK 56 gate + export/import tests pass; no legacy FS import if feasible |
| **16** | **SDK 56 → 57**: align deps; pin `expo` at `57.0.17+`; fix Router/React 19.3/type issues; prebuild; preview build; full smoke + update test + startup/memory sanity | 15 | Full SDK 57 gate passes; evidence recorded |
| **17** | **SDK 57 → 58 (target)**: upgrade to `expo@58.1.5` line via Expo tools; `expo install --fix`; RN 0.88.2/React 19.3.0; Strict TypeScript API fixes (no lingering legacy deep-import workaround); finalize FS API; update any Jest/Router config (e.g., async `renderRouter` if used); prebuild; **debug + minified R8 release builds**; run full device matrix, edge-to-edge, DB update test, backup/restore, PDF/share, a11y smoke; record cold-start/size/perf baselines | 16 | Full SDK 58 gate passes incl. minified release; no legacy FS; data preserved; perf/size baseline captured |
| **18** | Post-SDK cleanup: remove confirmed dead code/duplicate helpers (`src/lib/advanced.ts` if unused, `calculatorHelpers` consolidation, unused `Skeleton`/deps after audit), clean `package.json`/lockfile and scripts, remove build artifacts/signed URLs from repo per D-09, update README/architecture docs (keep ads claims pending Phase 5 wording) | 17; D-09 | `npm run verify` + doctor clean; smaller/no dead code; docs accurate for existing features |
| **19** | UI/UX redesign slice 1 — foundations: semantic color/typography/spacing tokens, theme contrast fixes/tokenized chart/gradients/tab bar, scale-aware `GpaRing`/`TrendChart`/PDF banner using active scale, shared state/feedback/snackbar/undo primitives and accessible form field/error patterns; tests/snapshots | 17/18; design accepted | Scale-aware visuals on 4.0 and 5.0 custom scale; tokens cover all UI; tests + light/dark checks |
| **20** | UI/UX redesign slice 2 — data flows/screens: Home + degree switcher/unresolved indicators; semester detail/course editor parity; Degrees/Scales/Scale builder with guarded delete/reassignment and validation; Planner/Trends/Target redesign; Settings/Support/Legal layout; onboarding truthful disclosure + legal ack (no ads copy until Phase 5 approved); ad slots optional **disabled/no-op placeholders only** | 19 | Section 12 acceptance criteria met per screen; a11y + dynamic type + error/empty/success tests; no regression in DB/backup/tests |
| **21** | Unity Ads spike (isolated branch off verified SDK 58 base): local Expo Module skeleton + `com.unity3d.ads:unity-ads:4.22.0`, config/test-mode flag, initialize/banner/interstitial test calls, consent setters; debug + minified release Android builds; manifest/R8/dependencies/offline/startup/size checks; U-01…U-13 answered | 17; D-02 approval to spike; supplied Game ID/placements (no Stats key) | Spike report with go/no-go recommendation; no production ad UI; branch mergeable only if GO |
| **22** | **Owner go/no-go decision** on ads (D-02) and finalize D-03/D-04/D-05/D-06/D-10/D-11 | 21 | Written decision recorded; if NO-GO: skip to step 27 (no-ads release path) |
| **23** | *(GO only)* Implement production ads architecture: Android-only Expo Module + config plugin (no iOS config), typed JS API/events/error boundaries, TS `AdProvider`/`AdCoordinator`/frequency store/build flags/kill switch, test-mode guard, consent ordering/storage separate from `pakigpa.settings.v1`/backups, banner slots at approved locations, interstitial eligibility per approved caps, offline/backoff behavior; unit tests for pure eligibility/frequency state machine | 21, 22 | Module builds debug + minified release; pure policy tests pass; core app never blocks on ads; no ads in no-ad zones; offline safe |
| **24** | *(GO only)* Implement/ integrate consent UX per D-04 (CMP or approved custom flow), ad privacy settings entry, consent matrix tests (accept all/deny/non-behavioral/underage if applicable/restart/change consent/restore backup must not grant consent); legal docs, onboarding disclosure, Settings privacy links, Support/Share copy, README, STORE_LISTING rewritten and approved (D-06); hosted Privacy Policy URL live; legal review recorded | 23; D-03–D-06, D-10 | Consent works before init; no ads before consent; all stale claims removed; legal/owner sign-off artifact; policy copy verified |
| **25** | *(GO only)* Ads native QA + policy QA: test-mode debug vs live-config release behavior, frequency caps/cooldowns with clock controls, no-fill/offline/background, Activity/lifecycle leak checks, R8 release; merged manifest permissions/AD_ID review; Play Console Data Safety/Advertising ID/audience/ads declarations completed; store listing “Contains ads”; privacy/legal cross-check | 23, 24; Play Console access | U-01…U-13 + Section 15 gate pass; policy/compliance checklist signed; merged manifest documented; no “no data” claims |
| **26** | *(Optional/GO)* Full regression + performance/a11y on combined build (SDK 58 + redesign + ads flag on in preview/test mode); decide ads production default via build flag per owner; verify rollback via flag-off/new build | 20, 25 | Combined candidate passes all gates; feature flag behavior verified; decision recorded |
| **27** | Final release candidate preparation: EAS production Android AAB build; update version/build number per owner; closed/internal testing; update README/release notes; collect QA/policy/perf evidence; owner production sign-off | 18–20 + (25/26 if GO); or no-ads path after 18–20 if NO-GO/delayed | Production AAB with corrected version; all checklists green; release evidence packet; explicit owner approval before any Play submission |
| **28** | *(Only on explicit owner authorization)* Play staged rollout per release plan; monitor crashes/ANRs/feedback/ad suitability; pause/rollback if thresholds breached; post-release report | 27 | Staged rollout executed/recorded with actual results; no unexecuted claims |

### 19.2 Parallelization guidance (without violating order) [R]

- Steps 4–12 are largely sequential but **test-writing can begin alongside fixes** (failing tests first). Step 14–17 are strictly sequential SDK steps; prerequisite metadata/doc cleanup may happen in parallel if it doesn't alter runtime.
- Step 21 spike can be prepared (docs/research, module skeleton) in parallel with steps 19–20 on an **isolated branch** only after step 17 is green; do not merge ad code into the main branch until step 22 GO and the base passes gates.
- Legal/CMP/Play Console discussions (D-03–D-06) should start **early** (during Steps 0–17) because they gate Phase 5; they do not block SDK migration.
- UI redesign slices (19–20) and ads implementation (23–25) can overlap only where files are disjoint and the base is stable; safer to finish redesign foundations before ad slot placement, and always keep legal/copy approval ahead of enabling ads.

### 19.3 What Part 2 must NOT do [C/R]

- Do not start Part 2 without explicit authorization; do not submit to Google Play in these phases without owner sign-off.
- Do not rename DB/tables/columns/settings key, alter app ID/EAS project, or perform destructive migrations; do not break v1 backup compatibility.
- Do not upgrade to SDK 59 beta or skip SDK steps; do not blindly use npm `latest` versions.
- Do not add Unity Stats API/credentials, iOS ad config, rewarded/app-open ads, mediation, other ad networks, or unapproved analytics.
- Do not invent legal approvals or claim tests/builds ran when they did not; record actual outputs/limitations.

---

## Appendix A — Baseline command record

All checks were executed read-only on 31 December 2026 in `/home/hamzapowerplayer/Desktop/Pakigpa/PakiGPA-main` with host Node `v26.15.1` and npm `11.21.3` (host only; CI Node is separate and unsupported for SDK 58). No source, package, config, native, or store files were edited in Part 1; `docs/` did not exist before this report.

| Command | Exit | Actual result (summary) |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | `0` | PASS — no TypeScript diagnostics |
| `npx jest --ci` | `0` | PASS — 2 test suites, 35 tests, 0 snapshots, ~0.7 s; suites: `__tests__/unit/calculator.test.ts`, `__tests__/unit/validation.test.ts` |
| `npm run audit` (`node scripts/pre-release-audit.js`) | `1` | FAIL — 1 issue: `FAIL unused dependency: expo-linking`; other static checks passed (per audit output); `AUDIT FAILED — 1 issue(s)` |
| `npm run verify` (`npm run audit && npm run typecheck && npm test`) | `1` | FAIL — stops at audit failure (did not reach typecheck/tests in that invocation; typecheck and Jest were run separately above and passed) |
| `npx expo-doctor` | `0` | PASS — 18/18 checks passed, no issues detected |
| `gzip -t build1_log.gz` / `file` inspection | non-zero | `build1_log.gz` is not valid gzip (`data`); unusable as log evidence |
| `build1_meta.json` inspection | n/a | Historic EAS Android production build `ERRORED`, `UNKNOWN_ERROR` at install-dependencies phase; app version 1.1.1 / versionCode 3 (build 3), SDK 54.0.0, profile production, distribution STORE; no artifacts; build ID `d95db051-d6da-4c54-918c-ef8eafd9d2fc`; project `@hamza3737/pakigpa`, EAS project ID `0c76f049-ec12-4c13-a250-b35585f5b1f5` |
| `docs/` / `docs/upgrade` inspection | n/a | Did not exist before this report; sole repository change in Part 1 is creation of `docs/upgrade/PART_1_ENTERPRISE_AUDIT.md` |

**Not run in Part 1 (by rule):** app builds (local/expo prebuild/EAS), Android/iOS simulators or devices, Unity SDK spike/builds, Play Console checks/submissions, migrations, installs/upgrades, source edits, tests beyond the existing suite, legal review. Nothing in this report should be read as claiming those ran.

## Appendix B — Source evidence index

| Area | Files reviewed | What was verified |
|---|---|---|
| App config & release | `app.json`, `eas.json`, `.github/workflows/ci.yml`, `package.json`, `package-lock.json`, `README.md`, `STORE_LISTING.md`, `build1_meta.json`, `build1_log.gz`, `log_url.txt` | Versions, IDs, EAS project, plugins, permissions `[]`, legacy splash config, edge-to-edge flag, scripts, dependency list, CI Node 20, historic failed build, stale docs/claims |
| Database | `src/lib/database.ts`, `src/types/index.ts` | `pakigpa.db`, tables/columns/indexes/FKs, pragmas, migrations v1/v2, user_version mechanics, sync open, test hook |
| Repositories & queue | `src/lib/repositories.ts`, `src/lib/writeQueue.ts` | CRUD behavior, duplicate semester PK reuse, deleteCourse boolean, deleteCustomScale no reference guard, custom scale JSON parse, restore order reset/blind insert, write queue serialization/result | 
| State/store | `src/store/AppContext.tsx`, `src/lib/settingsStore.ts`, `src/lib/validation.ts` | Snapshot reload, active degree fallback, ignored write results, applyBackup filtering/void result, clearAllData ordering, saveSettings side effect in updater, settings key `pakigpa.settings.v1`, backup schema/normalization, numeric parsing duplicate |
| Calculation | `src/lib/calculator.ts`, `src/lib/builtinScales.ts`, `src/lib/advanced.ts`, `src/lib/calculatorHelpers.ts` | Guarded finite math, half-up rounding, unresolved exclusion, marks precedence, planner/target clamps/4.0 assumptions, 9 scales/default/fallback, dead/duplicate helpers |
| Legal/onboarding | `src/legal/documents.ts`, `app/onboarding.tsx`, `app/legal/privacy.tsx`, `app/legal/terms.tsx` | Effective date hard-code, no-ads/no-data/no-third-party claims, under-13/under-18 statements, 4-step flow, Skip bypasses acknowledgment, no ads disclosure |
| Screens | `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`, `app/(tabs)/planner.tsx`, `app/(tabs)/trends.tsx`, `app/(tabs)/settings.tsx`, `app/semester/new.tsx`, `app/semester/[id].tsx`, `app/course/edit.tsx`, `app/degrees.tsx`, `app/scales.tsx`, `app/scale-builder.tsx`, `app/support.tsx` | Route inventory, layouts/navigation, feature behavior, component usage, hardcoded `/4`/chart bounds, marks edit bug, planner ref mutation/hardcoded bounds, semester duplicate/reorder/no course reorder, scale delete fallback, backup/restore UI, stale copy, a11y labels/touch targets |
| Export/files | `src/lib/export.ts`, `src/lib/haptics.ts`, `src/lib/theme.ts`, `src/hooks/useAppFonts.ts` | PDF `/4.00`, legacy FS import, temp cache writes, HTML escaping scope, haptics/theme/store patterns, font loading |
| UI library | `src/ui/components/*` (15 components), `src/ui/ErrorBoundary.tsx` | `GpaRing` `/4`, `TrendChart` fixed 0–4/literal colors, `Button` touch target, unused `Skeleton`, component inventory |
| Research evidence (audit scratch, not repo) | External docs/pages captured in `/tmp/opencode/pakigpa-audit/` (`sdk-55..58`, router/filesystem notes, Unity 4.22.0 docs, Google Play policies) | SDK step changes/versions, Unity API/requirements/consent/privacy disclosures, Play Data safety/AD_ID/Ads/Families policies and Families certified SDK list; npm registry metadata checked 31 Dec 2026 |

## Appendix C — Assumptions register

Assumptions are not confirmed by repository evidence and must be validated as indicated in Part 2. Each has a concrete validation hook so none silently becomes a design fact.

| ID | Assumption | Why unverified | Validation step |
|---|---|---|---|
| A-01 | No network calls exist in current app source | Based on source review/README; not runtime network trace | Static scan + device network monitor in baseline smoke |
| A-02 | Expo SQLite default journal mode and sync APIs remain compatible with SDK 58 and existing `database.ts` | No SDK 58 build/run possible in Part 1 | Compile + DB fixture tests + device update test at SDK 55–58 |
| A-03 | Old backup compatibility works for real legacy files; schema accepts legacy shapes as code suggests | No legacy backup fixture in repo | Create legacy fixtures from known v1 shape and test restore; confirm against genuine user backup if owner provides synthetic equivalent |
| A-04 | iOS build/release remains relevant; tablet layout expected because `supportsTablet: true` | No iOS build evidence and no recent device QA | Owner decision D-08; iOS smoke/build if maintained |
| A-05 | `expo-linking` is truly unused/removable once router peers considered | Import grep found none, but may be required transitively/peer | Inspect `expo-router` peerDependencies and test removing direct dependency with `expo-doctor`/build |
| A-06 | Unity Ads 4.22.0 methods/classes match docs (initialization config builder, banner/interstitial loaders, consent setters) | Docs reviewed, AAR not compiled/linked | Spike compile against actual AAR; U-05 |
| A-07 | Unity Ads 4.22.0 works under AGP 9.2.1/Kotlin 2.2/R8 with Expo Modules 2.0 and a native banner view | Version mismatch risk (docs Kotlin 2.1.x vs Expo 58 Kotlin 2.2); no build run | Spike U-01…U-04/U-06; minified release device test |
| A-08 | Unity Ads manifest merges permissions (INTERNET/ACCESS_NETWORK_STATE/AD_ID etc.) and activities; exact set unknown | Manifest not generated with dependency yet | Inspect merged manifest in spike; U-06; Play declarations |
| A-09 | A CMP/integration approach can pass consent/TCF strings to Unity for all required regions and Unity accepts ordering | No CMP chosen; Unity docs don't supply UI; legal scope undecided | Owner D-03/D-04; legal/CMP vendor technical validation in Phase 5 |
| A-10 | Existing test-count/README/STORE_LISTING discrepancies list is exhaustive enough for planning | README/store docs may contain more stale strings; grep audit partially done | Repository-wide string audit in Phase 0/5 before legal copy freeze |
| A-11 | SQL queries in repositories use bound parameters throughout | Source slices reviewed, not exhaustive line-by-line audit of every query | Full query review + injection-oriented restore/input tests |
| A-12 | Android auto-backup/data-extraction defaults apply and no encryption at rest beyond OS | Manifest/prebuild backup settings not inspected | Inspect prebuild manifest/data-extraction rules; document/configure intentionally |
| A-13 | `lucide-react-native`, `react-native-markdown-display` compatibility and usage are as expected | Exact installed peer metadata and import usage not fully checked in Part 1 | Import scan + `expo install --fix` + compile/build at SDK 58 |
| A-14 | Play target API level and current policy requirements at release time will be met by SDK 58 output | Policy/technical requirements change over time; not audited for future date | Pre-release Play Console/technical requirements check in Phase 6 |
| A-15 | Host Node `v26.15.1` results are representative of supported CI Node behavior | Different Node versions can differ (but SDK 58 supports 26+ per docs; CI Node 20 is unsupported) | Run `npm run verify` and tests on CI Node 22 LTS in Phase 0 |

---

*End of Part 1 report. Part 1 concluded at audit/design only; no implementation, build, install, migration, or store action was performed. Part 2 requires explicit authorization and resolution of the owner decisions in Section 18.*
