// Shapes mirror the Base44 entities (see PLAN.md → Data model).

export type Equipment =
  | 'Barbell' | 'Dumbbell' | 'Machine' | 'Cable'
  | 'Kettlebell' | 'Bodyweight' | 'Bands' | 'EZ Bar'

export type MuscleGroup =
  | 'Chest' | 'Back' | 'Shoulders' | 'Quads' | 'Hamstrings' | 'Glutes'
  | 'Calves' | 'Biceps' | 'Triceps' | 'Abs' | 'Forearms'

export type Goal =
  | 'maximal_strength' | 'hypertrophy' | 'power' | 'body_recomp' | 'general_fitness'

export type ExperienceLevel = 'intermediate' | 'advanced' | 'elite'

export interface UserProfile {
  id?: number
  frequency: number // days per week, 2–7
  session_length: number // minutes, 30–120
  equipment: Equipment[]
  goals: Goal[]
  experience_level: ExperienceLevel
  onboarding_complete: boolean
}

export interface AnchorExercise {
  id?: number
  muscle_group: MuscleGroup
  exercise_name: string
  equipment: Equipment
  is_primary: boolean
}

export interface PlanExercise {
  name: string
  muscle_group: MuscleGroup
  sets: number
  reps: string // e.g. "6-8"
  rir: string // e.g. "1-2"
  rest: string // e.g. "2-3 min"
  notes?: string
}

export interface PlanDay {
  day_name: string
  focus: string
  // Heavy days use the low-rep main-lift prescription; volume days use higher reps.
  // Missing on plans made before heavy/volume days existed (treated as heavy).
  kind?: 'heavy' | 'volume'
  // Set when the user renamed a day of a generated plan: the generator's name,
  // so the rename can be carried over when the plan is regenerated.
  generated_name?: string
  exercises: PlanExercise[]
}

export interface WorkoutPlan {
  id?: number
  name: string
  block_type: string
  summary: string
  status: 'active' | 'archived'
  created_at: string // ISO date-time
  // 'custom' plans were built by the user and are never replaced automatically.
  // Missing on plans made before custom plans existed (treated as generated).
  source?: 'generated' | 'custom'
  // As PlanDay.generated_name, for a renamed generated plan.
  generated_name?: string
  // When the current training block started, if restarted since created_at.
  block_started_at?: string
  days: PlanDay[]
}

export interface LoggedSet {
  weight: number // kg
  reps: number
  rir?: number
  completed: boolean
}

export interface LoggedExercise {
  name: string
  muscle_group: MuscleGroup
  target_sets: number
  target_reps: string
  target_rir: string
  target_rest?: string // e.g. "2-3 min"; drives the rest timer
  // The planned exercise, if this one was swapped in during the session.
  swapped_from?: string
  note?: string // e.g. "seat on 4"; shown the next time this exercise comes up
  sets: LoggedSet[]
}

export interface WorkoutLog {
  id?: number
  date: string // ISO date-time the session started
  day_name: string
  duration_min: number
  // in_progress logs are saved after every set so a session survives a reload
  status: 'in_progress' | 'complete'
  // Set when the session was started in a deload week.
  deload?: boolean
  note?: string // how the session went
  exercises: LoggedExercise[]
}

// An exercise the user added to the library themselves.
export interface CustomExercise {
  id?: number
  name: string
  muscle_group: MuscleGroup
  equipment: Equipment
  compound: boolean
  timed?: boolean // done for time (seconds) rather than reps
}

// Small key/value store for app state such as the last backup time.
export interface Setting {
  key: string
  value: unknown
}
