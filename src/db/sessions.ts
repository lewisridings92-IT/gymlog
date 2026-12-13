import { e1rm, logVolume } from '@/lib/calc'
import { findExercise, isTimed } from '@/lib/exercises'
import { history, parseRepRange, suggestNext } from '@/lib/progression'
import { deloadExercise } from '@/lib/schedule'
import { db } from './db'
import type { LoggedExercise, LoggedSet, PlanDay, PlanExercise, WorkoutLog } from './types'

// ── Building a session ───────────────────────────────────────────────────────

export interface ExerciseHint {
  note: string | null // e.g. "Last time: 100 kg × 8. Aim for more reps at the same weight."
  repsPlaceholder: number[] // per set: last session's reps, else the bottom of the range
}

// A new in-progress log for a plan day, with weights prefilled from history.
// In a deload week the sets are halved and the weights lightened.
export function buildSessionLog(
  day: PlanDay, logs: WorkoutLog[], now = new Date(), { deload = false }: { deload?: boolean } = {},
): Omit<WorkoutLog, 'id'> {
  const exercises = day.exercises.map((pe) => loggedExercise(pe, logs))
  return {
    date: now.toISOString(),
    day_name: day.day_name,
    duration_min: 0,
    status: 'in_progress',
    ...(deload && { deload: true }),
    exercises: deload ? exercises.map(deloadExercise) : exercises,
  }
}

type Target = Pick<PlanExercise, 'name' | 'muscle_group' | 'sets' | 'reps' | 'rir' | 'rest'>

// One exercise of a new session, with weights from the last time it was done.
function loggedExercise(pe: Target, logs: WorkoutLog[]): LoggedExercise {
  const lib = findExercise(pe.name)
  const suggestion = lib ? suggestNext(lib, pe.reps, logs) : null
  const last = history(pe.name, logs)[0]
  const weight = suggestion?.weight ?? last?.sets[0]?.weight ?? 0
  return {
    name: pe.name,
    muscle_group: pe.muscle_group,
    target_sets: pe.sets,
    target_reps: pe.reps,
    target_rir: pe.rir,
    target_rest: pe.rest,
    sets: Array.from({ length: pe.sets }, () => ({ weight, reps: 0, completed: false })),
  }
}

// Swaps an exercise in an unfinished session for another, keeping the planned
// sets, reps, RIR and rest. Weights come from the new exercise's history; sets
// already logged for the old one are dropped.
export function swapExercise(log: WorkoutLog, exIndex: number, name: string, logs: WorkoutLog[]): WorkoutLog {
  const lib = findExercise(name)
  const old = log.exercises[exIndex]
  if (!lib || !old) return log
  const reps = isTimed(name) === isTimed(old.name) ? old.target_reps : isTimed(name) ? '30-45 s' : '8-12'
  const swapped = loggedExercise(
    { name, muscle_group: lib.muscle_group, sets: old.sets.length, reps, rir: old.target_rir, rest: old.target_rest ?? '90 s' },
    logs,
  )
  const next: LoggedExercise = { ...swapped, target_sets: old.target_sets, swapped_from: old.swapped_from ?? old.name }
  // Swapping back to the planned exercise forgets the swap.
  if (next.swapped_from === name) delete next.swapped_from
  return { ...log, exercises: log.exercises.map((e, i) => (i === exIndex ? next : e)) }
}

// The note left on this exercise the last time it was done, if any.
export function lastNote(name: string, logs: WorkoutLog[]): string | null {
  const last = [...logs]
    .filter((l) => l.status === 'complete')
    .sort((a, b) => b.date.localeCompare(a.date))
    .find((l) => l.exercises.some((e) => e.name === name && e.note?.trim()))
  return last?.exercises.find((e) => e.name === name)?.note?.trim() ?? null
}

export function setExerciseNote(log: WorkoutLog, exIndex: number, note: string): WorkoutLog {
  return { ...log, exercises: log.exercises.map((e, i) => (i === exIndex ? withNote(e, note) : e)) }
}

export function setSessionNote(log: WorkoutLog, note: string): WorkoutLog {
  return withNote(log, note)
}

// Empty notes are removed rather than stored.
function withNote<T extends { note?: string }>(item: T, note: string): T {
  const { note: _old, ...rest } = item
  return (note.trim() ? { ...rest, note } : rest) as T
}

export function exerciseHint(ex: LoggedExercise, logs: WorkoutLog[]): ExerciseHint {
  const lib = findExercise(ex.name)
  const suggestion = lib ? suggestNext(lib, ex.target_reps, logs) : null
  const last = history(ex.name, logs)[0]
  const fallback = parseRepRange(ex.target_reps)?.min ?? (isTimed(ex.name) ? 30 : 8)
  return {
    note: suggestion?.note ?? null,
    repsPlaceholder: ex.sets.map((_, i) => last?.sets[i]?.reps ?? last?.sets.at(-1)?.reps ?? fallback),
  }
}

// ── Saving ───────────────────────────────────────────────────────────────────

export async function getInProgress(): Promise<WorkoutLog | null> {
  return (await db.logs.where('status').equals('in_progress').first()) ?? null
}

// Returns the unfinished session if there is one, otherwise starts a new one.
// Runs in a transaction so a double call can never create two sessions.
export async function startSession(day: PlanDay, logs: WorkoutLog[], options: { deload?: boolean } = {}): Promise<WorkoutLog> {
  return db.transaction('rw', db.logs, async () => {
    const existing = await getInProgress()
    if (existing) return existing
    const log = buildSessionLog(day, logs, new Date(), options)
    const id = await db.logs.add(log)
    return { ...log, id }
  })
}

export async function saveSession(log: WorkoutLog): Promise<void> {
  await db.logs.put(log)
}

export async function finishSession(log: WorkoutLog, now = new Date()): Promise<WorkoutLog> {
  const done: WorkoutLog = {
    ...log,
    status: 'complete',
    duration_min: Math.max(1, Math.round((now.getTime() - new Date(log.date).getTime()) / 60000)),
  }
  await db.logs.put(done)
  return done
}

export async function discardSession(id: number): Promise<void> {
  await db.logs.delete(id)
}

// ── Editing helpers (pure) ───────────────────────────────────────────────────

export function updateSet(log: WorkoutLog, exIndex: number, setIndex: number, patch: Partial<LoggedSet>): WorkoutLog {
  return {
    ...log,
    exercises: log.exercises.map((ex, i) =>
      i !== exIndex ? ex : { ...ex, sets: ex.sets.map((s, j) => (j === setIndex ? { ...s, ...patch } : s)) },
    ),
  }
}

export function addSet(log: WorkoutLog, exIndex: number): WorkoutLog {
  return {
    ...log,
    exercises: log.exercises.map((ex, i) => {
      if (i !== exIndex) return ex
      const prev = ex.sets.at(-1)
      return { ...ex, sets: [...ex.sets, { weight: prev?.weight ?? 0, reps: 0, completed: false }] }
    }),
  }
}

export function removeLastSet(log: WorkoutLog, exIndex: number): WorkoutLog {
  return {
    ...log,
    exercises: log.exercises.map((ex, i) => (i === exIndex && ex.sets.length > 1 ? { ...ex, sets: ex.sets.slice(0, -1) } : ex)),
  }
}

// ── Summary ──────────────────────────────────────────────────────────────────

export interface SessionStats {
  completedSets: number
  totalSets: number
  volume: number
}

export function sessionStats(log: WorkoutLog): SessionStats {
  const sets = log.exercises.flatMap((e) => e.sets)
  return { completedSets: sets.filter((s) => s.completed).length, totalSets: sets.length, volume: logVolume(log) }
}

export interface PersonalRecord {
  name: string
  set: LoggedSet
  previousBest: number // e1RM in kg, or reps for bodyweight work
}

const score = (s: LoggedSet) => (s.weight > 0 ? e1rm(s.weight, s.reps) : s.reps)

// Exercises where this session beat every earlier session. First-time exercises don't count.
export function personalRecords(log: WorkoutLog, previous: WorkoutLog[]): PersonalRecord[] {
  const earlier = previous.filter((l) => l.id !== log.id && l.status === 'complete' && l.date < log.date)
  return log.exercises.flatMap((ex) => {
    const best = ex.sets.filter((s) => s.completed && s.reps > 0).sort((a, b) => score(b) - score(a))[0]
    if (!best) return []
    const past = history(ex.name, earlier).flatMap((p) => p.sets)
    if (!past.length) return []
    const previousBest = Math.max(...past.map(score))
    return score(best) > previousBest ? [{ name: ex.name, set: best, previousBest }] : []
  })
}
