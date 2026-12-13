import type { MuscleGroup, PlanDay, PlanExercise, WorkoutPlan } from '@/db/types'
import { FREQUENCY } from '@/lib/options'

// Rules and helpers for plans the user builds themselves (the Build plan page).
// Exercises come from the library; sets, reps, RIR and rest are the user's own.

// Settings key for an unsaved plan the user is building.
export const PLAN_DRAFT_KEY = 'planDraft'

export const MAX_DAYS = FREQUENCY.max
export const MAX_SETS = 10
export const MAX_EXERCISES_PER_DAY = 15

export const RIR_OPTIONS = ['0', '0-1', '1', '1-2', '2', '2-3', '3', '3-4']
export const REST_OPTIONS = ['30 s', '45 s', '60 s', '60-90 s', '90 s', '2 min', '2-3 min', '3 min', '3-4 min', '4-5 min']

export interface CustomPlanDraft {
  name: string
  days: PlanDay[]
}

export function blankDay(index: number): PlanDay {
  return { day_name: `Day ${index + 1}`, focus: '', exercises: [] }
}

export function blankDraft(days: number): CustomPlanDraft {
  const count = Math.min(Math.max(days, 1), MAX_DAYS)
  return { name: 'My plan', days: Array.from({ length: count }, (_, i) => blankDay(i)) }
}

// Starts a draft from an existing plan, e.g. to customise a generated one.
// A focus that was filled in automatically is cleared again, so it keeps
// following the day's exercises while they are edited.
export function draftFromPlan(plan: Pick<WorkoutPlan, 'name' | 'days'>): CustomPlanDraft {
  return {
    name: plan.name,
    days: plan.days.map((d) => ({
      ...d,
      focus: d.focus === autoFocus(d.exercises) ? '' : d.focus,
      exercises: d.exercises.map((e) => ({ ...e })),
    })),
  }
}

// "1 exercise", "3 exercises".
export function countLabel(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`
}

// Moves an item up (-1) or down (+1). Returns the same array if it can't move.
export function move<T>(items: T[], index: number, by: -1 | 1): T[] {
  const to = index + by
  if (index < 0 || index >= items.length || to < 0 || to >= items.length) return items
  const next = [...items]
  ;[next[index], next[to]] = [next[to], next[index]]
  return next
}

// "Chest, Back & Shoulders": the day's muscles in the order they are trained.
// Busy days list the first three, e.g. "Chest, Back, Shoulders +3".
export function autoFocus(exercises: PlanExercise[]): string {
  const muscles = [...new Set(exercises.map((e) => e.muscle_group))] as MuscleGroup[]
  if (muscles.length === 0) return ''
  if (muscles.length > 4) return `${muscles.slice(0, 3).join(', ')} +${muscles.length - 3}`
  if (muscles.length === 1) return muscles[0]
  return `${muscles.slice(0, -1).join(', ')} & ${muscles[muscles.length - 1]}`
}

// Returns a message for the first problem found, or null if the draft can be saved.
export function validateDraft(draft: CustomPlanDraft): string | null {
  if (!draft.name.trim()) return 'Give your plan a name'
  if (draft.days.length === 0) return 'Add at least one day'
  if (draft.days.length > MAX_DAYS) return `A plan can have at most ${MAX_DAYS} days`
  const names = new Set<string>()
  for (const [i, day] of draft.days.entries()) {
    const label = day.day_name.trim()
    if (!label) return `Day ${i + 1} needs a name`
    const key = label.toLowerCase()
    if (names.has(key)) return `Two days are called "${label}". Give each day its own name`
    names.add(key)
    if (day.exercises.length === 0) return `Add at least one exercise to ${label}`
    if (day.exercises.length > MAX_EXERCISES_PER_DAY) return `${label} has more than ${MAX_EXERCISES_PER_DAY} exercises`
    for (const ex of day.exercises) {
      if (!Number.isInteger(ex.sets) || ex.sets < 1 || ex.sets > MAX_SETS)
        return `${ex.name} on ${label} needs 1–${MAX_SETS} sets`
      if (!ex.reps.trim()) return `${ex.name} on ${label} needs a rep target`
    }
  }
  return null
}

// Turns a valid draft into a plan ready to save. Blank focus lines are filled
// in from the day's muscles; text fields are trimmed.
export function buildCustomPlan(draft: CustomPlanDraft, now = new Date()): Omit<WorkoutPlan, 'id'> {
  const days = draft.days.map((d) => {
    const exercises = d.exercises.map((e) => ({ ...e, reps: e.reps.trim() }))
    // Custom days have no heavy/volume label; that only matters to the generator.
    // Nor do they need the generator's names for days that were renamed.
    const { kind: _kind, generated_name: _generated, ...rest } = d
    return { ...rest, day_name: d.day_name.trim(), focus: d.focus.trim() || autoFocus(exercises), exercises }
  })
  const exercises = days.reduce((n, d) => n + d.exercises.length, 0)
  return {
    name: draft.name.trim(),
    block_type: 'Custom',
    summary: `Your own plan: ${countLabel(days.length, 'day')}, ${countLabel(exercises, 'exercise')}.`,
    status: 'active',
    created_at: now.toISOString(),
    source: 'custom',
    days,
  }
}
