# PakiGPA — Part 2: Baseline Stabilization & Critical Bug Elimination

**Date:** 1 January 2027  
**Scope:** Expo SDK 54 baseline only. No SDK 55–58 upgrade work and no advertising integration was started.  
**Working tree:** No `.git` repository exists in this workspace; changes were made in place and verified from the working tree. `docs/upgrade/PART_1_ENTERPRISE_AUDIT.md` was left as the pre-existing Part 1 report.

## 1. Baseline observed before Part 2 edits

| Check | Result before edits |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npx jest --ci` | PASS — 2 suites, 35 tests |
| `npm run audit` | FAIL — `unused dependency: expo-linking` |
| `npm run verify` | FAIL — stopped at audit |
| `npx expo-doctor` | PASS — 18/18 checks |
| `npx expo install --check` | PASS — dependencies up to date |
| Local `npm ci` from a clean isolated copy | PASS — 955 packages installed in 26 s (`/tmp/opencode/npmci.log`) |

Preserved constraints: package/app identity `com.hamzapowerplayer.pakigpa`, EAS project `0c76f049-ec12-4c13-a250-b35585f5b1f5`, database filename `pakigpa.db`, existing table/column names, `pakigpa.settings.v1`, write queue, and v1 backup import compatibility.

## 2. Fixes delivered

### 2.1 P0 data-loss fixes

- **Marks-only course editing:** `src/lib/courseEditor.ts` plus `app/course/edit.tsx` now initialize the editor from the existing course's actual grading mode (`initialCourseEntry`) and preserve the opposing field unless the user explicitly switches modes (`resolveCourseFields`). Opening and saving a marks-only course no longer converts it to letter mode or drops marks.
- **Validation and persistence failures:** `src/lib/validation.ts` rejects non-positive credit hours (`gt(0)`), non-finite inputs, and invalid marks; repository writes (`src/lib/repositories.ts`) validate inputs and check affected row counts instead of assuming success. `AppContext` mutations now return `Result<T>`/`Result<void>`, and screens surface failures instead of showing false success.
- **Settings persistence:** settings are awaited outside React state updaters (`src/lib/settingsStore.ts`, `AppContext`); failures are reported to callers.
- **Destructive operations:** `wipeAllData` returns a boolean and settings are only reset after the database wipe succeeds; failures no longer look successful.
- **Duplicate semester:** duplicate now generates fresh IDs for the copied semester and courses while preserving original course order (`sortOrder`), rather than reusing IDs or scrambling order.
- **Custom scale references:** deletion/update guards prevent silently leaving degrees pointing at missing custom scales.

### 2.2 Backup / restore reliability

- Backup schema validation (`backupPayloadSchema`, `backupDumpSchema`) covers required fields, bounds, marks/credits, custom scale grade tables, and settings; malformed files are rejected without touching data.
- Cross-record integrity checks reject duplicate IDs, orphaned semesters/courses, unknown scale references, targets above the degree's scale maximum, and invalid grade bands.
- Legacy v1 backup normalization fills missing `totalCredits`, `targetCgpa`, `lastBackupAt`, missing `sortOrder`, and repairs stale `activeDegreeId`; legacy fixtures are tested.
- Course ordering is preserved on restore when present and deterministically assigned/repaired when absent or duplicated.
- `restoreAll` validates everything before wiping and runs inside a transaction; failed restores leave existing data unchanged.
- A pre-restore safety copy is stored in AsyncStorage under `pakigpa.safety-backup.v1` before any restore. Settings now expose **Restore previous data** to undo the last restore; `hasSafetyBackup`/`restoreSafetyBackup` are wired through the app store. Restoring a safety copy also keeps a safety copy of the data it replaces.
- Restore and backup alerts are result-aware; backup date (`lastBackupAt`) is stamped only after the share flow completes (and a warning is shown if the stamp cannot be saved).

### 2.3 Database migrations

- Migrations remain non-destructive and idempotent (v1 schema creation, v2 nullable `total_credits`/`target_cgpa` columns added only when missing).
- Added a guard in `migrateDatabase` that **refuses** to open a database whose `user_version` is newer than the latest supported schema version (currently 2), throwing before any schema change or version downgrade. `getDb` closes the connection if migration fails, and the test seam does not leak a failed instance.
- Foreign key enforcement (`PRAGMA foreign_keys = ON`) is verified by tests.

### 2.4 Scale-aware GPA calculations and displays

- `scaleMaxPoints(scale)` derives the active scale maximum instead of assuming 4.0.
- `planTarget` / `requiredAverage` are scale-aware and now return reachability (`achieved` / `reachable` / `impossible`) instead of clamping impossible targets to 4.0; `projectCgpa` accepts `maxPoints`.
- `gpaTone`, `GpaRing`, and `TrendChart` accept `maxPoints`; Home, Trends, Planner, and PDF transcript use the active scale maximum for denominators/labels/colours.
- `advanced.ts` conversion and scholarship helpers use the scale maximum (proportional thresholds for non-4.0 scales).

### 2.5 Honest privacy / advertising copy

- `src/legal/documents.ts` (effective 31 December 2026) now describes the app as local-first rather than claiming absolute offline/no-tracking operation, states that the current version shows no ads, and discloses the planned future Android-only Unity Ads banner integration (interstitials/rewarded not planned, no iOS ad configuration, no academic data sent to ad partners). The policy commits to updating before ads are enabled.
- Matching wording updated in `README.md`, `STORE_LISTING.md`, onboarding, legal screen subtitles, and empty/error copy. No advertising SDK, AdMob, mediation, rewarded ads, Stats API key, or iOS ad config was added.
- EAS build artifacts (`build1_meta.json`, corrupt `build1_log.gz`, expired signed URL in `log_url.txt`) were removed from the repository per audit R-20/D-09; `.gitignore` now ignores those patterns.

### 2.6 Release gate and tooling

- `scripts/pre-release-audit.js` now justifies `expo-linking` as an Expo Router runtime peer (still declared and version-pinned, not removed) with a comment explaining why; no suppression of real checks.
- `.github/workflows/ci.yml` uses Node 22 so the `node:sqlite`-backed database tests can run (app code does not use `node:sqlite`), and keeps audit, strict typecheck, Jest, and Android `expo export` gates.
- README test counts/status updated to the actual suite (164 tests, 9 suites).

## 3. Test coverage added

All new tests pass in the final run: **9 suites, 164 tests**.

- `__tests__/helpers/testDatabase.ts` — Node `node:sqlite` adapter implementing the app's `AppDatabase` surface, used only under Jest with `expo-sqlite` mocked; never touches `pakigpa.db`.
- `__tests__/unit/database.test.ts` (15 tests) — fresh v0→v2 schema, v1 fixture migration preserving rows, idempotent retry/partial v2 recovery, foreign keys, future-version refusal.
- `__tests__/unit/repositories.test.ts` (40 tests) — write-queue and repository CRUD/validation, duplicate semester fresh IDs and order, cascade deletes, restore-all transaction/validation, wipe-all, custom scale guards, failure row counts, test-seam replacement.
- `__tests__/unit/backupNormalization.test.ts` (22 tests) — legacy v1 fields, stale active degree repair, duplicate/orphan/invalid references, target vs scale max, custom scale tables, zero/negative/excess credits, order normalization, malformed settings.
- `__tests__/unit/courseEditor.test.ts` (12 tests) — marks-only preservation, explicit mode switching, opposing-field logic.
- `__tests__/unit/scales.test.ts` (25 tests) — scale max, projection/target reachability, conversion/scholarship scaling, gpa tone, custom scales.
- `__tests__/unit/exportTranscript.test.ts` (4 tests) — transcript denominator uses active scale maximum.
- `__tests__/unit/settingsStore.test.ts` (11 tests) — settings defaults/normalization/corruption/persistence failures and safety backup save/load/clear/failure paths.
- Existing `calculator.test.ts` and `validation.test.ts` (35 tests total) updated for `sortOrder` and still passing.

## 4. Final verification (1 January 2027)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | PASS, exit 0 |
| `npx jest --ci` | PASS, exit 0 — 9 suites / 164 tests, 0 snapshots |
| `npm run audit` | PASS, exit 0 — `AUDIT PASSED — production gates green` |
| `npm run verify` | PASS, exit 0 — audit + typecheck + Jest (9 suites / 164 tests) |
| `npx expo-doctor` | PASS, exit 0 — 18/18 checks passed |
| `npx expo install --check` | PASS, exit 0 — `Dependencies are up to date` |
| `npx expo export --platform android --max-workers 2` | PASS, exit 0 — 3,388 modules bundled, Android bundle emitted to `dist/` |
| Isolated `npm ci --no-audit --no-fund` (current lockfile) | PASS, exit 0 — added 955 packages in 26 s (`/tmp/opencode/npmci.log`) |

These results cover the SDK 54 baseline's static/test/bundle gates. The Android export is a Metro bundle, not a native EAS build or installable APK/AAB.

## 5. EAS build failure diagnosis (honest status)

Historic artifact inspected before removal (`build1_meta.json`):

- Build ID `d95db051-d6da-4c54-918c-ef8eafd9d2fc`, Android, profile `production`, distribution `STORE`, app `com.hamzapowerplayer.pakigpa` v1.1.1 (build version 3), SDK `54.0.0`, project `@hamza3737/pakigpa`, created 3 September 2026, duration ~10.5 s.
- Status **`ERRORED`**, `errorCode: UNKNOWN_ERROR`, message: “Unknown error. See logs of the Install dependencies build phase for more information.” No artifacts produced.

What was checked:

- `build1_log.gz` is not valid gzip (`file` reports plain `data`; `gzip -t` fails), so the phase log could not be read.
- `log_url.txt` held an already-expired signed Google Storage URL (signed 3 September 2026 for 900 seconds), so live logs were inaccessible.
- EAS CLI is not installed locally (`npx --no-install eas` unavailable) and no EAS credentials/session were available for a fresh cloud build or log fetch.
- The current lockfile/package.json install successfully via `npm ci` in a clean isolated directory on Node 26/npm 11 (`added 955 packages in 26 s`, exit 0), and the current source bundles successfully with `expo export`.
- `expo-doctor` (18/18) and `expo install --check` pass, and CI now pins Node 22.

Conclusion: the historic EAS `Install dependencies` failure is **not reproduced locally** and its root cause remains **unproven**. Evidence points away from a broken lockfile/package manifest and toward the EAS build environment (for example Node/npm image, registry/network, or EAS install step), but no fresh log exists to confirm that. A fresh EAS preview/production build from the current tree with valid owner credentials and inspection of its `Install dependencies` log is required before claiming EAS builds are fixed.

## 6. Remaining gaps / not executed

- **EAS cloud build:** not re-run; no new APK/AAB produced or installed.
- **Real device/emulator smoke tests:** not executed. Onboarding paths, file picker backup/restore on device, share/print PDF, screen-reader/dynamic-type/dark-contrast checks, and real `pakigpa.db` upgrade-over-install remain manual QA items. Data preservation is covered by the frozen v1 fixture migration, repository/restore tests, and the future-version refusal guard, not by testing an actual user device database.
- **Privacy hosting / Play Console:** hosted privacy policy and Data Safety form updates remain owner/platform tasks; Play submission is out of scope.
- **Out of scope and untouched:** SDK 55–58 upgrades, Unity Ads SDK/native spike/integration, ad consent UI, analytics, Ads Stats API key, iOS ad configuration, and UI redesign.
- **Repository hygiene:** no `.git` history exists, so no baseline diff/status can be produced; changes are tracked in the working tree and documented here. The pre-existing `PART_1_ENTERPRISE_AUDIT.md` was not modified.
