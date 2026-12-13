# Fitness App: Rebuild Plan

*Discussion saved 2026-09-29. **Changed to a personal, local-only iPhone app on 2026-10-08** (see "Decision" below). Source app: https://apex-cunning-form-fit.base44.app/ (Base44 app id `6ab916ff92fcca7b08eed01d`)*

## How this plan was produced

- The goal was to review the Base44 app with the Claude in Chrome extension and write a plan to rebuild it with Claude Code.
- Chrome loaded the app, but every screenshot and page read timed out (the page never reported as idle). This happened in two tabs, including with the tab in front.
- Workaround: the app's public JavaScript bundle (`/assets/index-0pC2s0t8.js`) was downloaded and analysed. Everything below comes from the real code.
- **Not visible:** the backend function `generateWorkoutPlan`, which runs on Base44's servers. Its code **can't be exported** (confirmed 2026-09-30), so it will be rebuilt as a rules engine (see "Plan generator" below).

## What the Base44 app is

Named **IronArchitect** in the code (saved to phones as "ApexForm"). A strength-training planner built around "anchor lifts": the exercises the user knows work for them.

### Screens / routes

| Route | Screen | What it does |
|---|---|---|
| `/onboarding` | Onboarding (4 steps) | Days per week (2–7), session length (30–120 min, step 5), equipment, goals, experience level. Saves the profile with `onboarding_complete: true`, then goes to `/anchors` |
| `/anchors` | Anchor lifts | Pick exercises for each of 11 muscle groups from a built-in library, filtered by equipment. Replaces the saved anchors, then calls `generateWorkoutPlan` (regenerate: false) and goes to `/plan`. Has a "Skip for now" button |
| `/` | Dashboard | "<Goal> Block" title, stats (sessions, total volume in k kg, plan days), plan summary, one card per training day with "Start Session", last 5 sessions |
| `/plan` | Plan | Block type, name and summary. Days expand to show exercises: sets, reps, RIR, rest, notes. Regenerate button. "Start this session" |
| `/workout/:dayIndex` | Workout logger | Live timer, weight and reps inputs for each set, tick sets complete, add/remove sets, progress bar, save, "Session Complete" summary |
| `/history` | History | Sessions list, and a Progress tab charting top weight and estimated 1RM per exercise (needs 2 or more sessions) |
| `/settings` | Settings | Edit profile, Regenerate Plan (uses the last 6 logs), Edit Anchor Lifts, Danger Zone: Reset Everything |

### Option lists

- **Equipment:** Barbell, Dumbbell, Machine, Cable, Kettlebell, Bodyweight, Bands, EZ Bar
- **Muscle groups:** Chest, Back, Shoulders, Quads, Hamstrings, Glutes, Calves, Biceps, Triceps, Abs, Forearms
- **Goals:** maximal_strength, hypertrophy, power, body_recomp, general_fitness
- **Experience:** intermediate (2–4 yrs), advanced (5+ yrs), elite
- **Onboarding defaults:** 4 days/week, Barbell/Dumbbell/Cable/Machine, hypertrophy, advanced, 75 min
- **Exercise library:** about 100 exercises, each with a name and equipment, grouped by muscle (e.g. Chest: Barbell Bench Press, Incline DB Press, Weighted Dips, Cable Crossover, Pec Deck…)

### Data model (Base44 entities)

- **UserProfile**: frequency, session_length, equipment[], goals[], experience_level, onboarding_complete
- **AnchorExercise**: muscle_group, exercise_name, equipment, is_primary
- **WorkoutPlan**: name, block_type, summary, status (`active`), days[] → { day_name, focus, exercises[] → { name, muscle_group, sets, reps, rir, rest, notes } }
- **WorkoutLog**: date, day_name, duration_min, exercises[] → { name, muscle_group, target_sets/reps/rir, sets[] → { weight, reps, rir, completed } }

### Calculations

- Volume = sum of weight × reps over completed sets
- Estimated 1RM (Epley formula) = weight × (1 + reps / 30); the top set is chosen by e1RM

## Decision (2026-10-08): personal app that stores data on the phone

The app is only for the user, on their **iPhone**. There are no accounts and no backend. The plan generator uses **rules only** (no Claude API). This replaces the earlier Supabase, Claude API and Vercel plan.

## Stack

- **Frontend:** React, Vite, TypeScript, Tailwind, shadcn/ui. Recharts for charts.
- **Storage:** IndexedDB on the phone through **Dexie**. The four Base44 entities become four local tables.
- **Offline, installable web app (PWA)** with `vite-plugin-pwa`. It is installed once from Safari with "Add to Home Screen" and then works offline in the gym.
- **Hosting:** GitHub Pages (free, but the repo has to be public). It only serves the app's code. Workout data never leaves the phone.
- **Node.js** is needed **on the PC only**, to build the app. The phone doesn't need it.

## Protecting the data (iPhone)

- Always open the app from the home-screen icon. Safari can clear storage for websites that haven't been added to the home screen.
- Call `navigator.storage.persist()` when the app starts.
- **Export/Import backup** in Settings: one JSON file, saved through the iOS share sheet (for example to iCloud Drive). Show a reminder after 7 days without a backup.
- The workout logger saves after every set, so a session survives a reload or crash.

## Plan generator (rules only, runs on the phone)

- **Inputs:** profile (days per week, session length, equipment, goals, experience), anchor lifts, and when regenerating, the last 6 workout logs.
- **Split:** full body for 2–3 days, upper/lower for 4, upper/lower + push/pull/legs for 5 (in that order), push/pull/legs for 6, push/pull/legs plus weak points for 7. Every big muscle is trained at least twice a week (Schoenfeld et al. 2016).
- **Heavy and volume days:** each day is `heavy` or `volume`. Heavy days use the goal's low-rep main-lift prescription and open each muscle with the main anchor. Volume days use higher reps on compound lifts and a different exercise for each muscle (daily undulating periodisation; Kassiano et al. 2022 on exercise variation). Strength and power blocks keep the main anchor on both days.
- **Movement patterns:** every library exercise has a `pattern` (e.g. `hinge`, `leg_curl`, `vertical_pull`, `rear_delt`). Day templates ask for patterns so a week covers vertical and horizontal pulls, hinges and leg curls (Maeo et al. 2021), squats and knee extensions, side and rear delts, and overhead triceps work (Maeo et al. 2023).
- **Weekly sets per muscle** by experience level (10–20, Schoenfeld et al. 2017; Pelland et al. 2024), planned one muscle at a time across the week. Compound lifts give half-set credit to the muscles they `assist` (e.g. presses → triceps, rows → biceps, squats → glutes), which lowers those muscles' direct sets by at most half. At most 8 sets per muscle per session.
- **Reps, RIR and rest by goal**, in four tiers: main lifts (first two compounds on a heavy day), secondary compounds, volume-day compounds and isolation lifts. E.g. strength main lifts 3–5 reps, RIR 1–2, rest 3–4 min. Rules are in `src/lib/generator/rules.ts`.
- **Exercises:** anchor lifts first, then the library filtered by equipment, preferring the requested pattern, then exercises not yet used for that muscle this week, then (on volume days) non-barbell options. Compound lifts go first in each day.
- **Session fit:** estimate the time per set plus rest, then trim accessories until the day fits the session length. A muscle's first exercise and key patterns are dropped last.
- **Regenerate:** if reps beat the target, add load (suggested increase), and swap out exercises that have stalled.
- Same inputs always give the same plan. Unit tests use sample profiles (2 days/30 min, 6 days/120 min, bodyweight only, and so on).

## Custom plans (added 2026-12-13)

- The user can build their own plan instead of, or as well as, generating one: after onboarding (`#/start` offers "Build it for me" or "Create my own"), and any time from the Plan tab, Settings, or the empty-plan cards.
- Builder at `#/plan/build` (blank) or `#/plan/build?from=active` (edit the active custom plan, or customise a generated one into a new custom plan). Exercises come from the library only; sets (1–10), reps, RIR and rest are the user's. Rules and validation are in `src/lib/customPlan.ts`.
- Plans have `source: 'generated' | 'custom'` (missing = generated; not indexed, so no new Dexie version). Custom plans are never replaced automatically: profile edits only rebuild generated plans, and generating over a custom plan needs a second tap.
- The unsaved draft is kept in the `planDraft` setting so it survives the app closing; it is not included in backups.

## Renaming plans and days (added 2026-12-13)

- Any plan and its days can be renamed from the Plan tab (pencil on the title; pencil beside each day on Home and the Plan tab). Day names must be unique within a plan (max 30 characters; plan names max 60). Logic is in `src/lib/planNames.ts`.
- On generated plans, a rename stores the generator's name in `generated_name` (on the plan and on each renamed day). Regenerating puts the user's names back on days the generator names the same, skipping any that would clash. Not indexed, so no new Dexie version.

## Usability round (added 2026-12-13)

- **Next up** on Home: the plan day after the most recent finished session of that plan, in order (`src/lib/schedule.ts`).
- **Swap during a workout:** same muscle and movement pattern first (`alternativesFor` in `src/lib/exercises.ts`). Keeps the planned targets; records `swapped_from` on the logged exercise. The plan is unchanged.
- **Own exercises:** `customExercises` table (Dexie `version(2)`, a new table so no upgrade function), included in backups (optional in older backups). Mirrored into the in-memory library by `CustomExerciseSync` so lookups stay synchronous; the generator never uses them. Each gets a default movement pattern for its muscle.
- **Undo** messages (`src/lib/toast.ts`, shown by `<Toaster />` in the layout, dismissed on navigation) for removing exercises/days and applying templates.
- **Builder:** Duplicate day; templates (Full body, Upper/Lower, PPL) matched to the user's equipment (`src/lib/templates.ts`).
- **Warm-ups and plates** for Barbell (20 kg bar) and EZ Bar (10 kg): bar × 10, then ~50/70/85% (`src/lib/warmup.ts`).
- **Notes:** `note` on a logged exercise (shown next time as "Last time: …") and on a session.
- **Training blocks:** `blockWeeks` setting (default 6); block starts at the plan's `block_started_at` or `created_at`. The last week is a deload: sessions started then halve the sets and take 10% off the weights (`deload: true` on the log). The v2 upgrade starts a block for the active plan on the day of the update, so older plans don't show as already finished.
- **Renaming past sessions** is offered after renaming a day, so History and Next up follow the new name.
- **Faster first load:** less-used screens are lazy routes; charts load only with History.
- **End-to-end tests:** Playwright in `e2e/`, emulated iPhone 15 (WebKit) and Pixel 7 (Chromium), run in CI before deploy.

## Cardio (added 2026-12-14)

- **Table:** `cardio` (Dexie `version(3)`, new table), included in backups (optional in older ones). Strength stats (volume, PBs, Next up) ignore it.
- **Recording** (`#/cardio`): log a past session, run a timer (`#/cardio/live`, from a saved start time with pause tracking, so it survives the phone locking), or an interval timer with Web Audio beeps and a screen wake lock. One running timer at a time. Detail at `#/cardio/:id`.
- **Fields:** activity (9 kinds), duration, distance (km or m by activity), effort 1–10, average HR, calories, notes. Pace per sport: /km, /500 m, /100 m or km/h (`src/lib/cardio.ts`).
- **Weekly target:** `cardioGoal` setting, default 150 moderate minutes; effort 7+ counts double (NHS/WHO).
- **Plan:** optional `cardio` target on the plan (sessions × minutes, intensity, optional activity; a session counts at 80%+ of the minutes) and optional `finisher` per day. Both are kept through regenerate and customise.
- **Tip:** hard cardio (effort 7+) within 24 h after, or just before, a leg-dominant day shows an interference tip (Wilson et al. 2012).
- **History:** cardio is in the session list; Progress has weekly cardio minutes and pace trends.
- **Not possible as a PWA:** background GPS on iPhone, direct Apple Health or Google Fit access, and Strava, Peloton or Garmin connections (their OAuth needs a server-held secret).

## Apple Watch import (added 2026-12-14)

- **Shortcut route:** an iOS Shortcut (Find Health Samples → Workouts, last 7 days → Repeat → Text JSON → Copy to Clipboard) copies one JSON object per workout; `#/cardio/import` reads the clipboard (or a paste box). It doesn't open a URL, because on iPhone that opens Safari with separate storage, not the home-screen app.
- **Export route:** the Health app's export.zip (or export.xml) is unzipped in chunks with `fflate` and scanned for `<Workout>` elements (`WorkoutScanner`), so large exports don't need to fit in memory. Reads both the old attribute totals and newer `<WorkoutStatistics>` (distance, active energy, average heart rate).
- **Parsing is forgiving** about units ("32.5 min", "5.1 km", "3.1 mi", "1464 kJ") and dates (ISO, Apple's "2026-12-14 07:30:00 +0000", Shortcuts' "14 Dec 2026 at 07:30") (`src/lib/healthImport.ts`).
- **Review before saving:** Apple types are mapped to activities (editable). Duplicates (within 3 minutes of an existing session) are skipped, and strength workouts start unticked. Saved sessions get `source: { app: 'apple_health', type }`.
- The Shortcut's exact output fields vary by iOS version; the import tolerates missing distance and energy.

## Build phases

1. **Setup:** Vite project, git, Tailwind/shadcn, dark theme, Dexie database, PWA setup.
2. **Onboarding:** the 4-step wizard, saved locally.
3. **Exercise library and anchors:** exercise data file, anchor picker with the equipment filter.
4. **Plan generator:** rules engine and tests, Plan page, Regenerate.
5. **Workout logger:** timer, set entry, rest timer, suggested weights from the last session, saving after every set.
6. **Dashboard and history:** stats, recent sessions, progress charts (top weight, e1RM, volume).
7. **Settings:** profile editing, Export/Import backup, backup reminder, Reset Everything.
8. **Deploy to the iPhone:** GitHub Pages, install from Safari, check offline use and persistent storage. *Live at https://lewisridings92-it.github.io/apexform/ since 2026-10-08.*

## Working method with Claude

- One phase per session: Claude builds it, runs it locally, and the user tries it before moving on.
- A `CLAUDE.md` in the project records decisions (stack, schema, style).

## Access & setup needed

- **Node.js LTS** on the PC: v24.20.0 (npm 11.19.0), installed with winget on 2026-10-08.
- Git and the GitHub CLI are already installed and logged in (`lewisridings92-IT`).
- Nothing else: no Supabase, Anthropic, Vercel or Resend accounts.

## Possible later additions

- An optional Claude-assisted plan generator (the user pastes their own API key, stored only on the phone).
- Backup sync to a cloud file.

## Open questions

None at the moment.
