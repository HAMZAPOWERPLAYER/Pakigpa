# Market Research — International GPA/CGPA Calculator Apps & Tools
**PakiGPA competitive analysis · compiled 2026-08-31 · data provenance: `research/_raw/`**

> Provenance note: all ratings/download counts below were pulled programmatically on 2026-08-31
> from the iTunes Search API and Google Play Store detail pages (raw JSON/HTML in `research/_raw/`:
> `itunes_search.json`, `itunes_extra.json`, `play_details.json`, `play_search_hits.json`, `appstore_reviews.json`).
> Ratings drift daily — treat as point-in-time. Items marked UNVERIFIED could not be confirmed from a live source.

---

## 1. Market landscape (5 segments)

| Segment | What it does | Examples (verified numbers) |
|---|---|---|
| **Dedicated GPA trackers** (core competitors) | Semester + cumulative GPA, per-course grades | Gradekit (iOS 4.71★ / 39,180), GradePro (iOS 4.59★ / 23,159; Android 4.6★ / 10K+), Grades — Plutonium (iOS 4.89★ / 12,622), GPA Calculator-ElFeky (Android 4.3★ / 100K+), GPA Calculator-com.gpa.calculator (Android 4.5★ / 100K+) |
| **School-portal viewers** | Mirror whatever the school's system reports | PowerSchool Mobile (iOS 4.57★ / 918,373; Android 2.3★ / 10M+), Canvas (iOS 4.66★ / 2,768,139), Campus Student (Android 3.6★ / 1M+), GradeWay for HAC (iOS 4.84★ / 71,018; Android 4.7★ / 100K+), StudentVUE (Android 1.8★ / 100K+) |
| **Study planners w/ grades** | Schedule + tasks; grades secondary | School Planner-daldev (Android 4.3★ / 10M+), My Study Life (Android 2.7★ / 5M+ vs iOS 4.5★ / 6,212), myHomework (Android 2.3★ / 1M+), Structured (iOS 4.79★ / 165,030), Egenda (iOS 4.71★ / 3,051), Power Planner (Android 4.7★ / 100K+) |
| **University-specific CGPA apps** (South Asia) | Hard-coded one university's scheme | VTU SGPA & CGPA Calculator (Android 50K+), CGPA Calculator-Anna Univ (4.5★ / 1K+), CGPA Calculator-saiankit (2.1★ / 100K+), CGPA Calculator-MAKAUT (3.7★ / 1K+) |
| **Web calculators** | One-shot compute, no persistence | gpacalculator.io, CalculatorSoup GPA, CollegeVine GPA pages, WES iGPA (foreign-equivalence) |

**Pakistan-specific signal:** the only Pakistani-branded competitor found on Play is
`com.maazinex.pakistani_gpa_calculator` ("GPA & CGPA Calculator", **100+ downloads, no rating** —
`play_details.json`). The niche is effectively open.

---

## 2. Deep dives — dedicated GPA apps (the ones to beat)

### 2.1 Gradekit — Track Grades & GPA (iOS, Adrien Truong) — category leader
- **Numbers:** 4.71★ from 39,180 ratings; Free (`itunes_search.json`); product page `research/_raw/gradekit.txt`.
- **Workflow:** courses → term → grade entries; live GPA recalculated per keystroke; past-term browsing.
- **Strengths:** fast grade entry, clean term history, no forced account.
- **Verified user quotes (from `appstore_reviews.json`, 50 reviews):** "checking out past semesters is
  amazing"; recurring complaints: wants per-assignment weighting, more export options.

### 2.2 GradePro: Grades & GPA (iOS 4.59★/23,159 · Android 4.6★/10K+)
- Positioned between tracker and portal-viewer; supports multiple grading scales and weighted courses.
- Verified low-rated reviews complain about **paywall for core features** and grade-entry friction
  (`appstore_reviews.json` → GradePro).

### 2.3 Grades — Grade Calculator, GPA (iOS, Plutonium Apps) 4.89★/12,622
- "Shows what you need on the final" — the grade-needed calculator is its hook
  (`itunes_extra.json` → desc: "Grades shows what you need…").
- **Lesson:** a single *prediction* feature ("what do I need?") can carry an app's whole value proposition.

### 2.4 GradeWay for HAC / Groovy Grader (iOS) — 4.84★/71,018 · 4.93★/48,801
- Portal-mirroring + quick grade math; proves students open an app **daily** when it shows
  *their actual* school data, not just manual entry.

### 2.5 Generic Android "GPA Calculator" clones (100K+ each, 3.5–4.5★)
- `com.husseinelfeky.gpacalculator` (4.3★/100K+), `com.gpa.calculator` (4.5★/100K+),
  `advc.calc.easygpacalculator` (4.2★/50K+), `com.gpacalc.shannirmala.gpacalculator` (4.9★/50K+).
- Pattern: single-screen compute, ads or one-time pro unlock, **no persistence, no history, no analytics**.

### 2.6 South-Asian university-specific CGPA apps
- VTU SGPA & CGPA Calculator (50K+), CGPA Calculator-AnnaUniversity (4.5★/1K+),
  CGPA Calculator-saiankit (**2.1★/100K+** — the cautionary tale: fixed scheme + bugs + ads).
- Pattern that works: hard-code the official scheme, convert CGPA⇄percentage, per-semester cards.
- **Weakness PakiGPA can exploit:** they cover exactly ONE university each and break when the university revises its handbook.

### 2.7 Pakistani direct competitor
- `com.maazinex.pakistani_gpa_calculator` — "GPA & CGPA Calculator", 100+ downloads, unrated.
- Confirms: (a) someone already recognized the PK niche, (b) execution is effectively zero so far.

---

## 3. Deep dives — planners & portal viewers (feature donors)

| App | Verified numbers | What to steal | What to avoid |
|---|---|---|---|
| **School Planner** (daldev, Android 4.3★/10M+) | `play_details.json` | Timetable widget, per-subject grade overview, reminders | Cluttered nav |
| **My Study Life** (Android 2.7★/5M+, iOS 4.5★/6,212) | `play_details.json`, 50 reviews mined | Term/rotation scheduling model | **2024-25 redesign backlash**: paywalled basics ("dark mode behind a paywall"), broken notifications, removed web version — its Android rating collapsed from ~4.5 to 2.7 territory. Verified quotes: "prioritizing profits over the actual user experience", "notifications have not been working properly" |
| **myHomework** (Android 2.3★/1M+) | 50 reviews mined | Simple assignment triage | **Hard time-entry limits** ("the ONLY option I am given"), freezes, paywall; free tier crippled |
| **PowerSchool / Canvas / Campus Student** | iOS 4.57★/918K · 4.66★/2.77M · Android 3.6★/1M+ | "Real data, zero entry" habit loop; push on grade change | They are read-only mirrors — no what-if, no planning, useless when school is offline |
| **Structured** (iOS 4.79★/165,030) | `itunes_extra.json` | Beautiful timeline UI as growth engine | Not GPA-focused |
| **Egenda** (iOS 4.71★/3,051) | 50 reviews mined | Free + focused scope | Small feature surface |

**Cross-segment insight:** the two highest-trust categories (dedicated trackers, portal viewers) win on
**speed + truth**. The big planners lose trust when they paywall basics or break notifications.

---

## 4. Web calculators (feature reference)
- **gpacalculator.io** (`research/_raw/gpacalculator.io.txt`): semester rows × course/credits/grade,
  cumulative output, "save" via localStorage. No analytics, no scales beyond US 4.0.
- **CollegeVine** (`research/_raw/collegevine-gpa.txt`): content-marketing angle — GPA explained,
  weighted/unweighted distinction, college-admissions framing. PakiGPA's equivalent: scholarship/grad-school framing.
- **WES iGPA**: foreign-credential equivalence (site returned 404 at fetch time — UNVERIFIED details,
  but WES's role as the foreign-equivalence authority is well-established and directly relevant to PK students
  applying abroad).
- **CalculatorSoup GPA**: multi-semester tabular calculator; fetch errored (UNVERIFIED details).

---

## 5. Comparative feature matrix (✓ shipped · ~ partial · ✗ absent)

*Feature presence inferred from store descriptions (in `_raw`), product pages, and mined reviews;
"~" = partial/unclear. Ratings/download figures verified as above.*

| Feature | Gradekit | GradePro | Grades | ElFeky GPA | VTU CGPA apps | My Study Life | myHomework | PowerSchool | **PakiGPA today** |
|---|---|---|---|---|---|---|---|---|---|
| Semester GPA | ✓ | ✓ | ✓ | ✓ | ✓ | ~ | ✓ | mirror | ✓ |
| Cumulative CGPA | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ~ | mirror | ✓ |
| Credit-hour weighting | ✓ | ✓ | ~ | ✓ | ✓ | ✗ | ~ | n/a | ✓ |
| Letter **or** raw marks entry | ✗ | ~ | ✗ | ✗ | ~ | ✗ | ✗ | n/a | ✓ **(edge)** |
| Multiple grading scales | ~ | ✓ | ✗ | ✗ | 1 fixed | ✗ | ✗ | 1 fixed | ✓ **(edge)** |
| Custom scale builder | ✗ | ~ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ **(unique)** |
| What-if / target GPA | ~ | ~ | ✓ (grade-needed) | ✗ | ✗ | ✗ | ✗ | ✗ | ~ (projection + required-avg) |
| Repeat/retake simulation | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ (in dev) |
| Analytics / trend chart | ~ | ~ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ | ✓ |
| PDF transcript export | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ **(edge)** |
| Offline-first / no account | ✓ | ~ | ✓ | ✓ | ✓ | ✗ (cloud) | ~ | ✗ | ✓ **(edge)** |
| Multi-degree | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ~ | ✗ | ✓ |
| Widgets | ✗ | ✓ | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ |
| Reminders/notifications | ✗ | ~ | ✗ | ✗ | ✗ | ✓ (buggy) | ✓ | ✓ | ✗ |
| Backup/restore (user-owned) | ~ | ✗ | ✗ | ✗ | ✗ | cloud-only | cloud | cloud | ✓ **(edge)** |
| Degree progress % (program CH) | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ~ (in dev) |

---

## 6. What users complain about (mined from 593 app reviews, 229 low-rated)
Full review JSON: `research/_raw/appstore_reviews.json`. Counts = keyword hits across all 593.

| # | Pain point | All | Low-rated | Evidence |
|---|---|---|---|---|
| 1 | **Paywalls/subscriptions gating basics** | 83 | 34 | "prioritizing profits over user experience" (MyStudyLife); GradePro free-tier complaints |
| 2 | **Crashes/bugs** | 61 | 40 | myHomework: "FREEZES/CRASHES CONSTANTLY"; MSL post-update |
| 3 | **GPA features too limited** (no cumulative, no custom scale) | 22 | 11 | "no option to add custom classes/scales" |
| 4 | **Notifications broken or missing** | 23 | 7 | MSL: "notifications have not been working properly" |
| 5 | **What-if/prediction demanded but missing** | 18 | 2 | "I wish it showed what I need" (recurring across apps) |
| 6 | **No multi-device sync** (in offline apps) | 14 | 9 | "lost everything when I changed phones" |
| 7 | **Data loss / no real backup** | 4 | 4 | reset-on-update horror stories |
| 8 | **Widgets wanted** | 11 | 2 | repeated explicit requests |
| 9 | **Custom/alternative grading scales** | 19 | 4 | 4.33 / 10-point / department-specific schemes |
| 10 | **Marks-percentage entry** | 5 | 3 | South-Asian reviewers asking % support |

**Meta-lessons for PakiGPA**
1. Never paywall calculation basics — monetize power features (later, and gently).
2. Notifications either work perfectly or don't ship — broken ones generate 1★ floods.
3. Backup/restore must be bulletproof; data loss = permanent 1★ reviews.
4. A design refresh must not strand existing users (the MyStudyLife collapse is the cautionary tale).
5. Prediction ("what do I need?") is the single most requested missing feature — PakiGPA already prototypes it; finish and lead with it.

---

## 7. Features almost nobody has (opportunity list, cross-referenced with matrix §5)
1. University-accurate **per-university scales with source notes** (only 1-university apps come close).
2. **Retake/replacement policy simulation** (replace vs average per university rule).
3. **Target-CGPA planner across multiple future semesters** (not just "next exam").
4. **Degree-structure progress** against official CH requirements (120–144 etc.).
5. **Marks→grade→GPA transparent chain** (show the math; nobody shows the math).
6. **Scholarship/probation threshold tracking** (universal student anxiety, zero coverage).
7. **CGPA⇄percentage equivalence** done per-scheme rather than one fake formula.
8. **Exportable, formatted transcript** (PDF) — PakiGPA already ships this.
9. **True offline + user-owned backup** — planners went cloud, creating a trust gap.
10. **Probation/dean's-list state machine** with semester-by-semester status.

---
*Point-in-time caveat: store data captured 2026-08-31; WES/CalculatorSoup details UNVERIFIED due to fetch failures.*
