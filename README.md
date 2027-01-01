# PakiGPA 🎓

**The smartest CGPA calculator for Pakistani university students.**

PakiGPA is a production-grade, **local-first** GPA/CGPA calculator built with Expo (React Native) + TypeScript. No login or account is required, and the core calculator works without an internet connection. All programs, semesters, courses, grades, custom scales, and settings are stored on your device in local storage (SQLite + AsyncStorage). Your academic data leaves the device only when you choose to export or share a backup or transcript — or through your device's own OS backup, if enabled.

## Features (free to use — no paywall or IAP in the current version)

- **Semester GPA calculator** — courses with name, credit hours, letter grade *or* raw marks %
- **CGPA calculator** — credit-hour-weighted cumulative GPA across all semesters
- **9 built-in grading scales** — HEC 4.0, NUST, FAST-NUCES, COMSATS, GIKI, UET, PU, LUMS, plus a configurable Relative/Curve scale
- **Custom scale builder** — define any letter→points→marks-band table for nonstandard schemes
- **Full CRUD** — add/edit/delete/reorder semesters and courses; duplicate a semester as a template
- **What-if planner** — project CGPA from planned grades; target-CGPA finder (average needed)
- **GPA trend chart** — semester-by-semester progression
- **PDF transcript export** — shareable summary for scholarships/resumes
- **JSON backup & restore** — versioned, validated, local backup owned by you
- **Multi-degree support** — track dual majors / transfers with per-degree scales
- **Light/dark theme** — system-following with manual override
- **Haptic feedback, entrance animations, skeletons, empty states, full screen-reader accessibility**

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Expo SDK 58 · React Native 0.88 · React 19.3 |
| Navigation | Expo Router (SDK 58, file-based) |
| Language | TypeScript strict (zero `any`, zero suppression) |
| Data | `expo-sqlite` (migrations, transactions, write-queue) + AsyncStorage (settings) |
| Validation | Zod at every boundary (forms, restore imports, settings) |
| Animation | react-native-reanimated 4 |
| Charts | react-native-svg (custom chart components) |
| Icons/Fonts | lucide-react-native · Inter via @expo-google-fonts |
| Legal docs | react-native-markdown-display (in-app, themed) |
| PDF | expo-print + expo-sharing |

## Architecture

```
app/                    # Expo Router screens (thin orchestration)
  (tabs)/               # Home · Planner · Trends · Settings
  onboarding.tsx        # 4-step skippable onboarding
  semester/             # new modal + [id] detail
  course/edit.tsx       # add/edit course modal
  degrees.tsx           # multi-degree management
  scales.tsx            # scale browser (builtin + custom)
  scale-builder.tsx     # custom scale editor
  support.tsx           # Developer Support
  legal/                # Terms & Privacy (in-app markdown)
src/
  lib/                  # calculator (pure, guarded), builtinScales, validation,
  │                     # database + migrations, repositories, writeQueue,
  │                     # settingsStore, export (PDF/JSON), theme tokens, haptics, id
  store/AppContext.tsx  # global store (React Context), memoized GPA pipeline
  ui/components/        # Screen, Header, Button, TextField, GradePicker, Card,
  │                     # ModalSheet, GpaRing, TrendChart, Skeleton, EmptyState…
  legal/documents.ts    # Terms & Privacy content
  types/                # domain types + Result<T>
__tests__/unit/         # 170 tests across 10 suites (logic, DB/migrations, repositories, backup/restore, SDK config)
```

**Data integrity:** every write funnels through a serialized write-queue (`src/lib/writeQueue.ts`) — rapid edits can never interleave into read-modify-write races. Destructive multi-table operations run in SQLite transactions. All reads validate on load; corrupt storage falls back to defaults, never crashes.

**Guarded math:** no unguarded division anywhere; zero-credit semesters return `null` GPA (rendered as `—`), never `NaN`/`Infinity`. Unresolvable grades are excluded from averages and surfaced to the user, never silently averaged as zero.

## Getting started

Expo SDK 58 tooling requires Node 22.13+ (or 24.3+); Node 22+ is also required for the test suite (`__tests__/unit/database.test.ts` uses Node's built-in `node:sqlite` as an isolated test double; app code does not use `node:sqlite`).

```bash
npm install        # already vendored if you received node_modules
npx expo start     # Expo Go for dev
```

- `npm run typecheck` — tsc --noEmit (passes with 0 errors)
- `npm test` — 170 tests across 10 suites (all passing)
- `npm run audit` — pre-release static audit (passes)
- `npm run verify` — audit + typecheck + tests (passes)

## QA status (current checklist)

Machine-verified in this environment:

- ✅ `tsc --noEmit` — zero errors, strict mode
- ✅ Credit hours ≤ 0 rejected at the validation layer with inline error (Zod `gt(0)` + test)
- ✅ GPA math is credit-weighted, never a naive average (unit-tested with fractional credits)
- ✅ Scale switching recalculates everything — grade points are resolved at read time from the active scale, never stored stale (architecture: `resolveCourse` on every summary computation)
- ✅ Custom scale builder rejects overlapping/non-contiguous percentage bands (0-100 covered exactly once)
- ✅ Single-save guard: Save button sets `loading` and is disabled while in-flight (prevents double-tap duplicates)
- ✅ Backup/restore round-trip validated by `backupPayloadSchema` before touching storage; legacy v1 backups normalized and invalid backups rejected with no changes; pre-restore safety copy kept on device
- ✅ DB migrations tested from fresh v0 and legacy v1 fixtures; future-version databases refused without modification
- ✅ Marks-only course edit preserves existing marks (no silent mode conversion)
- ✅ Duplicate semester creates fresh IDs and preserves course order; repository writes validate and report failures
- ✅ Zero-credit edge case: guard math returns `—`, never NaN/Infinity
- ✅ Scale-aware GPA displays/planner/target finder respect custom scales above 4.0
- ✅ Local-first data flow: academic data is stored on-device; the only paths that export your academic data are user-initiated backup/transcript export and system share/print calls
- ✅ Empty states on Home, Semester, Planner, Trends; ErrorBoundary wraps the app
- ✅ Developer Support shows HAMZA · hamzapowerplayer.global@gmail.com · +92 312 9584661
- ✅ Legal pages render as themed, scrollable in-app markdown
- ✅ Expo SDK 58 upgrade verified: `expo-doctor` 20/20, `expo install --check`, Android export, and Android/iOS `expo prebuild` pass; TypeScript 6 strict typecheck passes; legacy SDK 54 v2 database is preserved untouched by the current migration path
- ✅ SDK 58 regression suite (`sdk58Compatibility.test.ts`) guards removed app config fields, dependency alignment, TypeScript 6 config, and removed React Native APIs

Requires a real device/emulator to confirm (cannot be verified from this build host):

- ⬜ Dark-mode contrast spot-check on every screen
- ⬜ Screen-reader walkthrough (all controls carry `accessibilityRole` + `accessibilityLabel`)
- ⬜ Airplane-mode smoke test (core calculator works offline; future ad banners will need network access)
- ⬜ Clean-run console warning sweep

## Production build (EAS)

Native modules here (expo-sqlite, expo-print, etc.) are supported by Expo Go for dev, but ship via EAS:

```bash
npm i -g eas-cli
eas login
eas build:configure            # eas.json already present
eas build -p android --profile preview      # APK for testing
eas build -p android --profile production   # AAB for Play Store
eas submit -p android --latest
```

App ID: `com.hamzapowerplayer.pakigpa` · versionCode managed in `app.json`. The current build's permissions are the minimal set implied by used modules (file pick/share only) — no precise location, contacts, camera, or microphone permissions. Future Android ad-supported builds will add the advertising SDK's required network/advertising-ID permissions and must disclose them in the Privacy Policy and Play Console Data Safety form.

The SDK 58 upgrade updated native dependencies and requires a **fresh EAS build**; local verification covers Expo prebuild, export, and strict typecheck/tests, not a new cloud build or installable APK/AAB.

## ⚠️ Pre-release verification (important)

The built-in grading tables (HEC, NUST, FAST-NUCES, COMSATS, GIKI, UET, PU, LUMS) follow the **standard, widely-published Pakistani conventions** (HEC shape: A+/A 4.0, A- 3.67, B+ 3.33 … D 1.0, F 0.0; FAST flat A=4.0, etc.). Percentage-band cutoffs vary between departments and revisions of university handbooks, and live web verification was not possible from this build environment (search/fetch tooling was blocked).

**Before Play Store launch:** have someone at each target university compare the in-app table (Settings → Grading scales → View) against their official handbook, and adjust either the builtin table in `src/lib/builtinScales.ts` or — better — ship corrections through the in-app **Custom Scale Builder**, which exists precisely for this. The app copy already tells users the tables are estimates and to verify against official transcripts.

## Monetization

The current build has no advertising, premium tier, IAP, or feature gates enabled; RevenueCat and AdMob are not installed.

Approved plan for a future update: integrate **Unity Ads banner ads on Android only** (interstitials off by default; no AdMob, mediation, or rewarded ads; no iOS ad configuration). Advertising is **not live in this build**. Before shipping that update:

- Update the in-app Privacy Policy/Terms (already written to allow for future ad-supported versions) and publish the hosted version.
- Update `STORE_LISTING.md` and the Play Console Data Safety form to reflect the Unity SDK's actual data collection (e.g. advertising ID, IP address, approximate location, ad interactions, diagnostics).
- Verify SDK behavior against those disclosures and keep ads disabled on iOS.

## Support

Developer Support lives in Settings → Developer Support:
**HAMZA** · hamzapowerplayer.global@gmail.com · +92 312 9584661

# Pakigpa
