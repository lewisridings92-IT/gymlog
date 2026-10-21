import type { ExperienceLevel, Goal, MuscleGroup } from '@/db/types'
import type { Pattern } from '@/lib/exercises'

// ── Splits ───────────────────────────────────────────────────────────────────

// Heavy days use the goal's low-rep main-lift prescription and open each muscle
// with the main anchor. Volume days use higher reps and different exercises, so
// a muscle trained twice a week gets two different sessions (daily undulating
// periodisation; Kassiano et al. 2022 on exercise variation).
export type DayKind = 'heavy' | 'volume'

export interface Slot {
  muscle: MuscleGroup
  // Preferred movement for each exercise of this muscle, in order. Extra
  // exercises (when the muscle has enough sets) are chosen freely.
  patterns: Pattern[]
}

export interface DayTemplate {
  day_name: string
  focus: string
  kind: DayKind
  // Muscles trained this day, most important first.
  slots: Slot[]
}

export interface Split {
  name: string
  days: DayTemplate[]
}

const day = (day_name: string, focus: string, kind: DayKind, slots: Slot[]): DayTemplate => ({ day_name, focus, kind, slots })
const s = (muscle: MuscleGroup, ...patterns: Pattern[]): Slot => ({ muscle, patterns })

// Each week trains every big muscle at least twice (Schoenfeld et al. 2016) and
// each muscle through more than one movement: horizontal and vertical pulls,
// hinges and leg curls (Maeo et al. 2021), squats and knee extensions,
// side and rear delts, and overhead triceps work (Maeo et al. 2023).
const FULL_2 = [
  day('Full Body A', 'Full body · heavy', 'heavy', [
    s('Quads', 'squat', 'knee_ext'), s('Chest', 'flat_press'), s('Back', 'row', 'vertical_pull'), s('Hamstrings', 'hinge'),
    s('Shoulders', 'overhead_press', 'lateral'), s('Biceps', 'curl'), s('Triceps', 'overhead_ext'), s('Calves', 'standing_calf'),
    s('Abs', 'flexion'),
  ]),
  day('Full Body B', 'Full body · volume', 'volume', [
    s('Hamstrings', 'leg_curl', 'hinge'), s('Back', 'vertical_pull', 'row'), s('Chest', 'incline_press', 'fly'),
    s('Quads', 'lunge', 'knee_ext'), s('Glutes', 'thrust'), s('Shoulders', 'lateral', 'rear_delt'), s('Triceps', 'extension'),
    s('Biceps', 'lengthened_curl'), s('Abs', 'stability'),
  ]),
]

const FULL_3 = [
  day('Full Body A', 'Full body · heavy', 'heavy', [
    s('Quads', 'squat'), s('Chest', 'flat_press'), s('Back', 'row'), s('Hamstrings', 'leg_curl'), s('Shoulders', 'lateral'),
    s('Biceps', 'curl'), s('Triceps', 'overhead_ext'), s('Calves', 'standing_calf'), s('Abs', 'flexion'),
  ]),
  day('Full Body B', 'Full body · volume', 'volume', [
    s('Hamstrings', 'hinge'), s('Back', 'vertical_pull'), s('Chest', 'incline_press'), s('Quads', 'lunge', 'knee_ext'),
    s('Glutes', 'thrust'), s('Shoulders', 'overhead_press', 'rear_delt'), s('Triceps', 'extension'), s('Biceps', 'lengthened_curl'),
    s('Abs', 'stability'),
  ]),
  day('Full Body C', 'Full body · volume', 'volume', [
    s('Glutes', 'thrust'), s('Chest', 'incline_press', 'fly'), s('Back', 'row', 'vertical_pull'), s('Quads', 'squat', 'knee_ext'),
    s('Shoulders', 'rear_delt', 'lateral'), s('Biceps', 'hammer'), s('Triceps', 'overhead_ext'), s('Calves', 'seated_calf'),
    s('Forearms', 'wrist'),
  ]),
]

const UPPER_HEAVY = [
  s('Chest', 'flat_press', 'fly'), s('Back', 'row', 'vertical_pull'), s('Shoulders', 'overhead_press', 'lateral'),
  s('Biceps', 'curl'), s('Triceps', 'overhead_ext'), s('Forearms', 'wrist'),
]
const UPPER_VOLUME = [
  s('Back', 'vertical_pull', 'row'), s('Chest', 'incline_press', 'fly'), s('Shoulders', 'lateral', 'rear_delt'),
  s('Triceps', 'extension'), s('Biceps', 'lengthened_curl', 'hammer'), s('Forearms', 'grip'),
]
const LOWER_HEAVY = [
  s('Quads', 'squat', 'knee_ext'), s('Hamstrings', 'hinge'), s('Glutes', 'thrust'), s('Calves', 'standing_calf'), s('Abs', 'flexion'),
]
const LOWER_VOLUME = [
  s('Hamstrings', 'leg_curl', 'hinge'), s('Quads', 'lunge', 'knee_ext'), s('Glutes', 'thrust', 'abduction'),
  s('Calves', 'seated_calf'), s('Abs', 'stability'),
]

const PUSH_HEAVY = [s('Chest', 'flat_press', 'fly'), s('Shoulders', 'overhead_press', 'lateral'), s('Triceps', 'overhead_ext')]
const PUSH_VOLUME = [s('Chest', 'incline_press', 'fly'), s('Shoulders', 'lateral', 'overhead_press'), s('Triceps', 'extension', 'overhead_ext')]
const PULL_HEAVY = [s('Back', 'row', 'vertical_pull'), s('Shoulders', 'rear_delt', 'lateral'), s('Biceps', 'curl'), s('Forearms', 'wrist')]
const PULL_VOLUME = [
  s('Back', 'vertical_pull', 'row'), s('Shoulders', 'rear_delt', 'lateral'), s('Biceps', 'lengthened_curl', 'hammer'), s('Forearms', 'grip'),
]
const LEGS_VOLUME = [
  s('Quads', 'squat', 'knee_ext'), s('Hamstrings', 'leg_curl'), s('Glutes', 'thrust', 'abduction'),
  s('Calves', 'seated_calf'), s('Abs', 'stability'),
]
const WEAK_POINTS = [
  s('Shoulders', 'lateral', 'rear_delt'), s('Biceps', 'preacher'), s('Triceps', 'overhead_ext'), s('Calves', 'standing_calf'), s('Abs', 'flexion'),
]

const PPL = [
  day('Push A', 'Chest, shoulders, triceps · heavy', 'heavy', PUSH_HEAVY),
  day('Pull A', 'Back, rear delts, biceps · heavy', 'heavy', PULL_HEAVY),
  day('Legs A', 'Legs · heavy squat and hinge', 'heavy', LOWER_HEAVY),
  day('Push B', 'Chest, shoulders, triceps · volume', 'volume', PUSH_VOLUME),
  day('Pull B', 'Back, rear delts, biceps · volume', 'volume', PULL_VOLUME),
  day('Legs B', 'Legs · volume', 'volume', LEGS_VOLUME),
]

export function splitFor(frequency: number): Split {
  switch (frequency) {
    case 2:
      return { name: 'Full body', days: FULL_2 }
    case 3:
      return { name: 'Full body', days: FULL_3 }
    case 4:
      return {
        name: 'Upper/lower',
        days: [
          day('Upper A', 'Upper body · heavy', 'heavy', UPPER_HEAVY),
          day('Lower A', 'Lower body · heavy squat and hinge', 'heavy', LOWER_HEAVY),
          day('Upper B', 'Upper body · volume', 'volume', UPPER_VOLUME),
          day('Lower B', 'Lower body · volume', 'volume', LOWER_VOLUME),
        ],
      }
    case 5:
      // Upper and lower first, so there are 2+ days before a muscle's second session.
      return {
        name: 'Upper/lower + push/pull/legs',
        days: [
          day('Upper', 'Upper body · heavy', 'heavy', [
            s('Chest', 'flat_press'), s('Back', 'row', 'vertical_pull'), s('Shoulders', 'overhead_press', 'lateral'),
            s('Biceps', 'curl'), s('Triceps', 'overhead_ext'),
          ]),
          day('Lower', 'Lower body · heavy squat and hinge', 'heavy', [
            s('Quads', 'squat'), s('Hamstrings', 'hinge', 'leg_curl'), s('Glutes', 'thrust'), s('Calves', 'standing_calf'), s('Abs', 'flexion'),
          ]),
          day('Push', 'Chest, shoulders, triceps · volume', 'volume', PUSH_VOLUME),
          day('Pull', 'Back, rear delts, biceps · volume', 'volume', PULL_VOLUME),
          day('Legs', 'Legs · volume', 'volume', LEGS_VOLUME),
        ],
      }
    case 6:
      return { name: 'Push/pull/legs', days: PPL }
    case 7:
      return {
        name: 'Push/pull/legs + weak points',
        days: [...PPL, day('Weak Points', 'Delts, arms, calves, abs · volume', 'volume', WEAK_POINTS)],
      }
    default:
      throw new Error(`No split for ${frequency} days per week`)
  }
}

// ── Weekly volume ────────────────────────────────────────────────────────────

const BIG: MuscleGroup[] = ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes']

// Muscles are planned in this order across the whole week. A compound lift
// gives half-set credit to the muscles it `assists`, which always come later,
// so their direct sets can be reduced (fractional sets, Pelland et al. 2024).
export const MUSCLE_ORDER: MuscleGroup[] = [
  'Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes', 'Triceps', 'Biceps', 'Calves', 'Abs', 'Forearms',
]

// Weekly hard sets for a hypertrophy block, by experience, inside the 10–20
// sets most research supports (Schoenfeld et al. 2017; Pelland et al. 2024).
// Arm and glute targets include the half-set credit from compound lifts.
const WEEKLY_SETS: Record<ExperienceLevel, { big: number; arms: number; small: number; forearms: number }> = {
  intermediate: { big: 12, arms: 10, small: 8, forearms: 4 },
  advanced: { big: 15, arms: 13, small: 10, forearms: 6 },
  elite: { big: 18, arms: 16, small: 12, forearms: 6 },
}

// Heavier goals need fewer sets because each one is more fatiguing.
const VOLUME_FACTOR: Record<Goal, number> = {
  hypertrophy: 1,
  body_recomp: 0.9,
  maximal_strength: 0.8,
  power: 0.7,
  general_fitness: 0.75,
}

export function weeklySets(muscle: MuscleGroup, experience: ExperienceLevel, goal: Goal): number {
  const base = WEEKLY_SETS[experience]
  const sets = muscle === 'Forearms' ? base.forearms
    : BIG.includes(muscle) ? base.big
    : muscle === 'Biceps' || muscle === 'Triceps' ? base.arms
    : base.small
  return Math.round(sets * VOLUME_FACTOR[goal])
}

// Each set of a compound lift counts this much for the muscles it assists.
export const ASSIST_CREDIT = 0.5

// Direct sets a muscle still needs after credit from compound lifts. Credit
// covers at most half the target, so every muscle keeps real direct work.
export function directSets(target: number, credit: number, days: number): number {
  return Math.max(2 * days, Math.ceil(target / 2), Math.round(target - ASSIST_CREDIT * credit))
}

// Past about 8 sets for one muscle in one session, extra sets add little
// (Pelland et al. 2024), so the rest goes on another day.
export const MAX_SETS_PER_MUSCLE_PER_DAY = 8

// Splits a muscle's weekly direct sets over its days as evenly as possible.
// Volume days take any extra sets.
export function spreadSets(sets: number, kinds: DayKind[]): number[] {
  const n = kinds.length
  const result = Array<number>(n).fill(Math.floor(sets / n))
  const order = kinds.map((k, i) => ({ k, i }))
    .sort((a, b) => Number(a.k === 'heavy') - Number(b.k === 'heavy') || a.i - b.i)
  for (let j = 0, left = sets - result[0] * n; left > 0; j++, left--) result[order[j % n].i]++
  return result.map((x) => Math.min(MAX_SETS_PER_MUSCLE_PER_DAY, Math.max(2, x)))
}

// Splits a day's sets for one muscle into exercises of 2–5 sets each.
// Small muscles get one exercise until they need more than 5 sets. When the day
// asks for several movements, each gets an exercise if the sets allow.
export function setsPerExercise(sets: number, muscle: MuscleGroup, movements = 1): number[] {
  if (sets <= 0) return []
  const small = !BIG.includes(muscle)
  const byVolume = sets <= (small ? 5 : 4) ? 1 : sets <= 8 ? 2 : 3
  const count = Math.max(byVolume, Math.min(movements, Math.floor(sets / 2)))
  const each = Math.max(2, Math.floor(sets / count))
  const result = Array<number>(count).fill(each)
  for (let i = 0, left = sets - each * count; left > 0; i++, left--) result[i % count]++
  return result.map((n) => Math.min(n, 5))
}

// How important a muscle is to keep when a session must be shortened.
export function musclePriority(muscle: MuscleGroup): number {
  if (BIG.includes(muscle)) return 10
  if (muscle === 'Biceps' || muscle === 'Triceps') return 5
  if (muscle === 'Forearms') return 1
  return 3 // Calves, Abs
}

// Movements a week should keep when a session has to be shortened.
export const KEY_PATTERNS = new Set<Pattern>([
  'vertical_pull', 'row', 'hinge', 'leg_curl', 'squat', 'knee_ext', 'lateral', 'rear_delt', 'overhead_ext',
])

// ── Prescriptions ────────────────────────────────────────────────────────────

export interface Prescription {
  reps: string
  rir: string
  rest: string
  restSec: number
}

const P = (reps: string, rir: string, rest: string, restSec: number): Prescription => ({ reps, rir, rest, restSec })

// On heavy days, `compound` is for the main lifts (the first MAIN_LIFTS_PER_DAY
// compounds) and later compound lifts use `secondary`. On volume days every
// compound lift uses `volume`.
export const PRESCRIPTIONS: Record<
  Goal,
  { compound: Prescription; secondary: Prescription; volume: Prescription; isolation: Prescription; note?: string }
> = {
  maximal_strength: {
    compound: P('3-5', '1-2', '3-4 min', 210),
    secondary: P('6-8', '1-2', '2 min', 120),
    volume: P('6-8', '2', '2-3 min', 150),
    isolation: P('8-10', '1-2', '90 s', 90),
  },
  power: {
    compound: P('3-5', '2-3', '3 min', 180),
    secondary: P('5-8', '2', '2 min', 120),
    volume: P('5-8', '2-3', '2 min', 120),
    isolation: P('8-12', '2', '90 s', 90),
    note: 'Move the weight as fast as you can with good form.',
  },
  hypertrophy: {
    compound: P('6-10', '1-2', '2-3 min', 150),
    secondary: P('8-12', '1-2', '2 min', 120),
    volume: P('10-15', '1-2', '2 min', 120),
    isolation: P('10-15', '0-1', '60-90 s', 75),
  },
  body_recomp: {
    compound: P('6-8', '1-2', '2 min', 120),
    secondary: P('8-12', '1-2', '90 s', 90),
    volume: P('10-12', '1-2', '90 s', 90),
    isolation: P('10-15', '1-2', '60 s', 60),
  },
  general_fitness: {
    compound: P('8-12', '2-3', '90 s', 90),
    secondary: P('10-12', '2-3', '90 s', 90),
    volume: P('12-15', '2-3', '90 s', 90),
    isolation: P('12-15', '2-3', '60 s', 60),
  },
}

export const MAIN_LIFTS_PER_DAY = 2

// Holds and carries are prescribed in seconds instead of reps.
export const TIMED_REPS = '30-45 s'

// ── Session timing ───────────────────────────────────────────────────────────

export const WARM_UP_MIN = 5
export const SETUP_MIN = 1 // per exercise
export const COMPOUND_WARM_UP_SETS_MIN = 2 // ramp-up sets before each compound lift
export const WORK_SEC = { compound: 45, isolation: 35 }
