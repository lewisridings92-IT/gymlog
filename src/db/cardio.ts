import { elapsedSec, pauseTimer, resumeTimer } from '@/lib/cardio'
import type { ImportedWorkout } from '@/lib/healthImport'
import { db } from './db'
import type { CardioActivity, CardioIntervals, CardioSession } from './types'

export async function completedCardio(): Promise<CardioSession[]> {
  return db.cardio.where('status').equals('complete').toArray()
}

export async function getCardioInProgress(): Promise<CardioSession | null> {
  return (await db.cardio.where('status').equals('in_progress').first()) ?? null
}

export type CardioDetails = Pick<CardioSession, 'distance_m' | 'effort' | 'avg_hr' | 'calories' | 'note'>

// Removes empty optional fields so they aren't stored as 0 or ''.
function clean(details: CardioDetails): CardioDetails {
  const out: CardioDetails = {}
  if (details.distance_m) out.distance_m = details.distance_m
  if (details.effort) out.effort = details.effort
  if (details.avg_hr) out.avg_hr = details.avg_hr
  if (details.calories) out.calories = details.calories
  if (details.note?.trim()) out.note = details.note.trim()
  return out
}

// Logs a session that has already happened, e.g. read off a treadmill.
export async function logCardio(
  session: Pick<CardioSession, 'date' | 'activity' | 'duration_sec'> & CardioDetails & Pick<CardioSession, 'finisher_for'>,
): Promise<number> {
  if (session.duration_sec <= 0) throw new Error('Enter how long the session lasted')
  const { date, activity, duration_sec, finisher_for, ...details } = session
  return (await db.cardio.add({
    date, activity, duration_sec, status: 'complete', ...clean(details), ...(finisher_for && { finisher_for }),
  }))!
}

// Starts the timer. If one is already running, that one is returned instead.
export async function startCardio(
  activity: CardioActivity,
  options: { intervals?: CardioIntervals; finisher_for?: string } = {},
  now = new Date(),
): Promise<CardioSession> {
  return db.transaction('rw', db.cardio, async () => {
    const running = await getCardioInProgress()
    if (running) return running
    const session: CardioSession = {
      date: now.toISOString(),
      activity,
      status: 'in_progress',
      duration_sec: 0,
      timer: { started_at: now.toISOString(), paused_ms: 0 },
      ...(options.intervals && { intervals: options.intervals }),
      ...(options.finisher_for && { finisher_for: options.finisher_for }),
    }
    const id = await db.cardio.add(session)
    return { ...session, id }
  })
}

export async function setCardioPaused(session: CardioSession, paused: boolean, now = new Date()): Promise<CardioSession> {
  if (!session.timer) return session
  const next = { ...session, timer: paused ? pauseTimer(session.timer, now) : resumeTimer(session.timer, now) }
  await db.cardio.put(next)
  return next
}

// Stops the clock and saves the session with the details from the finish form.
export async function finishCardio(session: CardioSession, details: CardioDetails, durationSec?: number, now = new Date()): Promise<CardioSession> {
  const duration = Math.round(durationSec ?? (session.timer ? elapsedSec(session.timer, now.getTime()) : session.duration_sec))
  if (duration <= 0) throw new Error('Enter how long the session lasted')
  const { timer: _timer, distance_m: _d, effort: _e, avg_hr: _h, calories: _c, note: _n, ...rest } = session
  const done: CardioSession = { ...rest, status: 'complete', duration_sec: duration, ...clean(details) }
  await db.cardio.put(done)
  return done
}

export async function deleteCardio(id: number): Promise<void> {
  await db.cardio.delete(id)
}

// Saves workouts imported from Apple Health as finished cardio sessions.
export async function importWorkouts(workouts: ImportedWorkout[]): Promise<number> {
  const sessions: CardioSession[] = workouts.map((w) => ({
    date: w.start,
    activity: w.activity,
    status: 'complete',
    duration_sec: w.duration_sec,
    ...(w.distance_m && { distance_m: w.distance_m }),
    ...(w.calories && { calories: w.calories }),
    ...(w.avg_hr && { avg_hr: w.avg_hr }),
    source: { app: 'apple_health', type: w.appleType },
  }))
  await db.cardio.bulkAdd(sessions)
  return sessions.length
}
