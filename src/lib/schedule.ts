import type { LoggedExercise, PlanDay, WorkoutLog, WorkoutPlan } from '@/db/types'

// ── Next up ──────────────────────────────────────────────────────────────────

// The plan day that follows the most recent finished session of this plan,
// going round in order (after the last day comes the first). With no matching
// session, the first day is next.
export function nextDayIndex(days: Pick<PlanDay, 'day_name'>[], logs: Pick<WorkoutLog, 'date' | 'day_name' | 'status'>[]): number {
  if (!days.length) return -1
  const names = days.map((d) => d.day_name)
  const last = [...logs]
    .filter((l) => l.status === 'complete' && names.includes(l.day_name))
    .sort((a, b) => b.date.localeCompare(a.date))[0]
  if (!last) return 0
  return (names.indexOf(last.day_name) + 1) % days.length
}

// ── Training blocks ──────────────────────────────────────────────────────────
// A block runs from when the plan was made (or the block was restarted) for a
// set number of weeks. The last week is a deload: fewer sets, lighter weights.

export const BLOCK_WEEKS_KEY = 'blockWeeks'
export const DEFAULT_BLOCK_WEEKS = 6
export const BLOCK_WEEK_OPTIONS = [4, 5, 6, 7, 8]
const WEEK_MS = 7 * 86_400_000

export interface BlockStatus {
  week: number // 1-based; can run past `weeks` if the block isn't restarted
  weeks: number
  deload: boolean // this is the last week of the block
  over: boolean // the block has finished
}

export function blockStart(plan: Pick<WorkoutPlan, 'created_at' | 'block_started_at'>): string {
  return plan.block_started_at ?? plan.created_at
}

export function blockStatus(startIso: string, weeks: number, now = new Date()): BlockStatus {
  const week = Math.max(1, Math.floor((now.getTime() - new Date(startIso).getTime()) / WEEK_MS) + 1)
  return { week, weeks, deload: week === weeks, over: week > weeks }
}

// Deload week: about half the sets and 10% less weight (rounded to 2.5 kg),
// keeping the reps. Sets already logged are left alone.
export const DELOAD_LOAD = 0.9

export function deloadExercise(ex: LoggedExercise): LoggedExercise {
  const sets = Math.max(1, Math.ceil(ex.target_sets / 2))
  return {
    ...ex,
    target_sets: sets,
    sets: ex.sets.slice(0, sets).map((s) => ({ ...s, weight: s.weight ? roundTo(s.weight * DELOAD_LOAD, 2.5) : 0 })),
  }
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step
}
