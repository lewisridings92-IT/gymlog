import type { CustomExercise, Equipment, MuscleGroup } from '@/db/types'

// The movement an exercise trains. Splits ask for patterns so a week covers
// each muscle in more than one way (e.g. both a hip hinge and a leg curl).
export type Pattern =
  | 'flat_press' | 'incline_press' | 'fly' // Chest
  | 'vertical_pull' | 'row' | 'deadlift' | 'pullover' // Back
  | 'overhead_press' | 'lateral' | 'rear_delt' // Shoulders
  | 'squat' | 'lunge' | 'knee_ext' // Quads
  | 'hinge' | 'leg_curl' // Hamstrings
  | 'thrust' | 'abduction' | 'step_up' | 'sumo' // Glutes
  | 'standing_calf' | 'seated_calf' // Calves
  | 'curl' | 'lengthened_curl' | 'preacher' | 'hammer' | 'chin_up' // Biceps
  | 'press' | 'overhead_ext' | 'extension' // Triceps
  | 'flexion' | 'stability' // Abs
  | 'wrist' | 'grip' // Forearms

export interface Exercise {
  name: string
  muscle_group: MuscleGroup
  equipment: Equipment
  // Multi-joint lifts go first in a session and get lower rep ranges.
  compound: boolean
  pattern: Pattern
  // Other muscles that do real work in the lift. Each set counts as half a set
  // for them when the weekly volume is worked out.
  assists: MuscleGroup[]
  // Added by the user. Never chosen by the plan generator.
  custom?: boolean
}

type Row = [name: string, equipment: Equipment, compound: boolean, pattern: Pattern, assists?: MuscleGroup[]]

const C = true // compound
const I = false // isolation

// Assists only point to muscles that come later in the generator's muscle order
// (see MUSCLE_ORDER in generator/rules.ts), so their credit is known in time.
const TRI: MuscleGroup[] = ['Triceps']
const BI: MuscleGroup[] = ['Biceps']
const GLU: MuscleGroup[] = ['Glutes']

// Grouped by the main muscle trained. Names are unique across the library.
// Order matters: without anchors, the plan generator prefers earlier entries.
const LIBRARY: Record<MuscleGroup, Row[]> = {
  Chest: [
    ['Barbell Bench Press', 'Barbell', C, 'flat_press', TRI],
    ['Incline Barbell Bench Press', 'Barbell', C, 'incline_press', TRI],
    ['Dumbbell Bench Press', 'Dumbbell', C, 'flat_press', TRI],
    ['Incline DB Press', 'Dumbbell', C, 'incline_press', TRI],
    ['Dumbbell Fly', 'Dumbbell', I, 'fly'],
    ['Machine Chest Press', 'Machine', C, 'flat_press', TRI],
    ['Incline Machine Press', 'Machine', C, 'incline_press', TRI],
    ['Pec Deck', 'Machine', I, 'fly'],
    ['Cable Crossover', 'Cable', I, 'fly'],
    ['Weighted Dips', 'Bodyweight', C, 'flat_press', TRI],
    ['Push-Up', 'Bodyweight', C, 'flat_press', TRI],
    ['Kettlebell Floor Press', 'Kettlebell', C, 'flat_press', TRI],
    ['Band Chest Press', 'Bands', C, 'flat_press', TRI],
  ],
  Back: [
    ['Barbell Row', 'Barbell', C, 'row', BI],
    ['Lat Pulldown', 'Cable', C, 'vertical_pull', BI],
    ['Pull-Up', 'Bodyweight', C, 'vertical_pull', BI],
    ['Chest-Supported DB Row', 'Dumbbell', C, 'row', BI],
    ['Seated Cable Row', 'Cable', C, 'row', BI],
    ['One-Arm Dumbbell Row', 'Dumbbell', C, 'row', BI],
    ['Machine Row', 'Machine', C, 'row', BI],
    ['T-Bar Row', 'Machine', C, 'row', BI],
    ['Pendlay Row', 'Barbell', C, 'row', BI],
    ['Weighted Pull-Up', 'Bodyweight', C, 'vertical_pull', BI],
    ['Chin-Up', 'Bodyweight', C, 'vertical_pull', BI],
    ['Conventional Deadlift', 'Barbell', C, 'deadlift', ['Hamstrings', 'Glutes']],
    ['Straight-Arm Pulldown', 'Cable', I, 'pullover'],
    ['Kettlebell Row', 'Kettlebell', C, 'row', BI],
    ['Band Lat Pulldown', 'Bands', C, 'vertical_pull', BI],
  ],
  Shoulders: [
    ['Overhead Press', 'Barbell', C, 'overhead_press', TRI],
    ['Seated DB Shoulder Press', 'Dumbbell', C, 'overhead_press', TRI],
    ['Arnold Press', 'Dumbbell', C, 'overhead_press', TRI],
    ['Dumbbell Lateral Raise', 'Dumbbell', I, 'lateral'],
    ['Rear Delt DB Fly', 'Dumbbell', I, 'rear_delt'],
    ['Machine Shoulder Press', 'Machine', C, 'overhead_press', TRI],
    ['Machine Lateral Raise', 'Machine', I, 'lateral'],
    ['Reverse Pec Deck', 'Machine', I, 'rear_delt'],
    ['Cable Lateral Raise', 'Cable', I, 'lateral'],
    ['Face Pull', 'Cable', I, 'rear_delt'],
    ['Pike Push-Up', 'Bodyweight', C, 'overhead_press', TRI],
    ['Kettlebell Press', 'Kettlebell', C, 'overhead_press', TRI],
    ['Band Pull-Apart', 'Bands', I, 'rear_delt'],
  ],
  Quads: [
    ['Back Squat', 'Barbell', C, 'squat', GLU],
    ['Front Squat', 'Barbell', C, 'squat', GLU],
    ['Bulgarian Split Squat', 'Dumbbell', C, 'lunge', GLU],
    ['Dumbbell Walking Lunge', 'Dumbbell', C, 'lunge', GLU],
    ['Leg Press', 'Machine', C, 'squat', GLU],
    ['Hack Squat', 'Machine', C, 'squat', GLU],
    ['Belt Squat', 'Machine', C, 'squat', GLU],
    ['Leg Extension', 'Machine', I, 'knee_ext'],
    ['Pistol Squat', 'Bodyweight', C, 'lunge', GLU],
    ['Sissy Squat', 'Bodyweight', I, 'knee_ext'],
    ['Goblet Squat', 'Kettlebell', C, 'squat', GLU],
    ['Banded Squat', 'Bands', C, 'squat', GLU],
  ],
  Hamstrings: [
    ['Romanian Deadlift', 'Barbell', C, 'hinge', GLU],
    ['Dumbbell RDL', 'Dumbbell', C, 'hinge', GLU],
    ['Good Morning', 'Barbell', C, 'hinge', GLU],
    ['Stiff-Leg Deadlift', 'Barbell', C, 'hinge', GLU],
    ['Lying Leg Curl', 'Machine', I, 'leg_curl'],
    ['Seated Leg Curl', 'Machine', I, 'leg_curl'],
    ['Cable Pull-Through', 'Cable', C, 'hinge', GLU],
    ['Nordic Curl', 'Bodyweight', I, 'leg_curl'],
    ['Kettlebell Swing', 'Kettlebell', C, 'hinge', GLU],
    ['Band Leg Curl', 'Bands', I, 'leg_curl'],
  ],
  Glutes: [
    ['Barbell Hip Thrust', 'Barbell', C, 'thrust'],
    ['Machine Hip Thrust', 'Machine', C, 'thrust'],
    ['Dumbbell Step-Up', 'Dumbbell', C, 'step_up'],
    ['Sumo Deadlift', 'Barbell', C, 'sumo'],
    ['Hip Abduction Machine', 'Machine', I, 'abduction'],
    ['Cable Kickback', 'Cable', I, 'thrust'],
    ['Single-Leg Glute Bridge', 'Bodyweight', I, 'thrust'],
    ['45° Back Extension', 'Bodyweight', I, 'thrust'],
    ['Kettlebell Sumo Deadlift', 'Kettlebell', C, 'sumo'],
    ['Banded Glute Bridge', 'Bands', I, 'thrust'],
  ],
  Calves: [
    ['Barbell Calf Raise', 'Barbell', I, 'standing_calf'],
    ['Single-Leg DB Calf Raise', 'Dumbbell', I, 'standing_calf'],
    ['Standing Calf Raise', 'Machine', I, 'standing_calf'],
    ['Seated Calf Raise', 'Machine', I, 'seated_calf'],
    ['Leg Press Calf Raise', 'Machine', I, 'standing_calf'],
    ['Bodyweight Calf Raise', 'Bodyweight', I, 'standing_calf'],
  ],
  Biceps: [
    ['Barbell Curl', 'Barbell', I, 'curl'],
    ['EZ Bar Curl', 'EZ Bar', I, 'curl'],
    ['EZ Bar Preacher Curl', 'EZ Bar', I, 'preacher'],
    ['Dumbbell Curl', 'Dumbbell', I, 'curl'],
    ['Incline Dumbbell Curl', 'Dumbbell', I, 'lengthened_curl'],
    ['Hammer Curl', 'Dumbbell', I, 'hammer'],
    ['Machine Preacher Curl', 'Machine', I, 'preacher'],
    ['Cable Curl', 'Cable', I, 'curl'],
    ['Close-Grip Chin-Up', 'Bodyweight', C, 'chin_up'],
    ['Band Curl', 'Bands', I, 'curl'],
  ],
  Triceps: [
    ['Close-Grip Bench Press', 'Barbell', C, 'press'],
    ['EZ Bar Skull Crusher', 'EZ Bar', I, 'extension'],
    ['Dumbbell Overhead Extension', 'Dumbbell', I, 'overhead_ext'],
    ['Machine Dip', 'Machine', C, 'press'],
    ['Cable Pushdown', 'Cable', I, 'extension'],
    ['Overhead Cable Extension', 'Cable', I, 'overhead_ext'],
    ['Dips', 'Bodyweight', C, 'press'],
    ['Diamond Push-Up', 'Bodyweight', C, 'press'],
    ['Band Pushdown', 'Bands', I, 'extension'],
  ],
  Abs: [
    ['Weighted Decline Sit-Up', 'Dumbbell', I, 'flexion'],
    ['Machine Crunch', 'Machine', I, 'flexion'],
    ['Cable Crunch', 'Cable', I, 'flexion'],
    ['Pallof Press', 'Cable', I, 'stability'],
    ['Hanging Leg Raise', 'Bodyweight', I, 'flexion'],
    ['Ab Wheel Rollout', 'Bodyweight', I, 'stability'],
    ['Plank', 'Bodyweight', I, 'stability'],
    ['Band Pallof Press', 'Bands', I, 'stability'],
  ],
  Forearms: [
    ['Barbell Wrist Curl', 'Barbell', I, 'wrist'],
    ['Reverse EZ Bar Curl', 'EZ Bar', I, 'wrist'],
    ['Dumbbell Wrist Curl', 'Dumbbell', I, 'wrist'],
    ["Farmer's Carry", 'Dumbbell', I, 'grip'],
    ['Cable Reverse Curl', 'Cable', I, 'wrist'],
    ['Dead Hang', 'Bodyweight', I, 'grip'],
    ["Kettlebell Farmer's Carry", 'Kettlebell', I, 'grip'],
  ],
}

export const EXERCISES: Exercise[] = Object.entries(LIBRARY).flatMap(([muscle, rows]) =>
  rows.map(([name, equipment, compound, pattern, assists = []]) => ({
    name,
    muscle_group: muscle as MuscleGroup,
    equipment,
    compound,
    pattern,
    assists,
  })),
)

const BY_NAME = new Map(EXERCISES.map((e) => [e.name, e]))

// Done for time rather than reps.
const TIMED = new Set(['Plank', 'Dead Hang', "Farmer's Carry", "Kettlebell Farmer's Carry"])

export function isTimed(name: string): boolean {
  return TIMED.has(name) || customTimed.has(name)
}

export function findExercise(name: string): Exercise | undefined {
  return BY_NAME.get(name) ?? customByName.get(name)
}

// ── Exercises the user added ─────────────────────────────────────────────────
// Kept in the customExercises table and mirrored here (see CustomExerciseSync)
// so lookups stay synchronous. The generator only uses EXERCISES.

// A movement pattern for custom exercises, so swaps can offer similar lifts.
const DEFAULT_PATTERN: Record<MuscleGroup, [compound: Pattern, isolation: Pattern]> = {
  Chest: ['flat_press', 'fly'],
  Back: ['row', 'pullover'],
  Shoulders: ['overhead_press', 'lateral'],
  Quads: ['squat', 'knee_ext'],
  Hamstrings: ['hinge', 'leg_curl'],
  Glutes: ['thrust', 'abduction'],
  Calves: ['standing_calf', 'standing_calf'],
  Biceps: ['chin_up', 'curl'],
  Triceps: ['press', 'extension'],
  Abs: ['stability', 'flexion'],
  Forearms: ['grip', 'wrist'],
}

let customExercises: Exercise[] = []
let customByName = new Map<string, Exercise>()
let customTimed = new Set<string>()

export function setCustomExercises(list: CustomExercise[]): void {
  customExercises = list.map((c) => ({
    name: c.name,
    muscle_group: c.muscle_group,
    equipment: c.equipment,
    compound: c.compound,
    pattern: DEFAULT_PATTERN[c.muscle_group][c.compound ? 0 : 1],
    assists: [],
    custom: true,
  }))
  customByName = new Map(customExercises.map((e) => [e.name, e]))
  customTimed = new Set(list.filter((c) => c.timed).map((c) => c.name))
}

// The built-in library followed by the user's own exercises.
export function allExercises(): Exercise[] {
  return [...EXERCISES, ...customExercises]
}

// Returns a message if the name can't be used for a new exercise.
export function validateExerciseName(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Give the exercise a name'
  if (trimmed.length > 40) return 'Keep it to 40 characters'
  const key = trimmed.toLowerCase()
  if (allExercises().some((e) => e.name.toLowerCase() === key)) return `"${trimmed}" is already in the library`
  return null
}

// Library exercises (and the user's own) that could stand in for this one:
// same muscle, same movement pattern first, then the rest of that muscle.
// Equipment the user has comes first; the exercise itself is left out.
export function alternativesFor(name: string, equipment: Equipment[], exclude: string[] = []): Exercise[] {
  const ex = findExercise(name)
  if (!ex) return []
  const skip = new Set([name, ...exclude])
  const rank = (e: Exercise) => (e.pattern === ex.pattern ? 0 : 2) + (equipment.includes(e.equipment) ? 0 : 1)
  return allExercises()
    .filter((e) => e.muscle_group === ex.muscle_group && !skip.has(e.name))
    .map((e, i) => ({ e, i, r: rank(e) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map(({ e }) => e)
}

// Exercises for one muscle group that use only the given equipment.
export function exercisesFor(muscle: MuscleGroup, equipment: Equipment[]): Exercise[] {
  return EXERCISES.filter((e) => e.muscle_group === muscle && equipment.includes(e.equipment))
}
