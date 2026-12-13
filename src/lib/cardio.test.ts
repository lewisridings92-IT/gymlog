import { describe, expect, it } from 'vitest'
import type { CardioSession, MuscleGroup } from '@/db/types'
import {
  activitiesWithPace, effortLabel, elapsedSec, formatDistance, fromMetres, intensityOf, intervalPhase, intervalsTotalSec,
  isLegDay, legDayClash, pace, paceTrend, pauseTimer, planCardioDone, resumeTimer, thisWeekCardio, toMetres, weeklyCardio,
} from './cardio'

const session = (over: Partial<CardioSession>): CardioSession => ({
  date: '2026-12-14T08:00:00', activity: 'run', status: 'complete', duration_sec: 1800, ...over,
})

describe('distance and pace', () => {
  it('converts distance per activity', () => {
    expect(toMetres('run', 5.25)).toBe(5250)
    expect(toMetres('row', 2000)).toBe(2000)
    expect(fromMetres('run', 5250)).toBe(5.25)
    expect(formatDistance('run', 5250)).toBe('5.25 km')
    expect(formatDistance('row', 2000)).toBe('2,000 m')
  })

  it('formats pace the way each sport talks about it', () => {
    expect(pace('run', 5000, 25 * 60)).toBe('5:00 /km')
    expect(pace('row', 2000, 8 * 60)).toBe('2:00 /500m')
    expect(pace('swim', 1000, 20 * 60)).toBe('2:00 /100m')
    expect(pace('cycle', 30000, 3600)).toBe('30.0 km/h')
  })

  it('has no pace without a distance or for activities that do not use one', () => {
    expect(pace('run', undefined, 1800)).toBeNull()
    expect(pace('stairs', 1000, 1800)).toBeNull()
    expect(pace('run', 5000, 0)).toBeNull()
  })
})

describe('effort', () => {
  it('maps 1-10 effort to intensity and words', () => {
    expect([1, 3, 4, 6, 7, 10].map(intensityOf)).toEqual(['easy', 'easy', 'moderate', 'moderate', 'hard', 'hard'])
    expect(intensityOf(undefined)).toBe('moderate')
    expect(effortLabel(9)).toBe('All out')
  })
})

describe('weekly cardio', () => {
  const now = new Date('2026-12-16T12:00:00') // a Wednesday

  it('counts this week only and doubles vigorous minutes', () => {
    const week = thisWeekCardio([
      session({ date: '2026-12-14T08:00:00', duration_sec: 1800, effort: 5 }), // Monday, 30 moderate
      session({ date: '2026-12-15T08:00:00', duration_sec: 1200, effort: 8 }), // Tuesday, 20 vigorous
      session({ date: '2026-12-13T08:00:00', duration_sec: 3600 }), // last Sunday
      session({ date: '2026-12-16T08:00:00', status: 'in_progress', duration_sec: 600 }),
    ], now)
    expect(week).toMatchObject({ minutes: 50, vigorousMinutes: 20, credit: 70, sessions: 2 })
  })

  it('lists recent weeks including empty ones', () => {
    const weeks = weeklyCardio([session({ date: '2026-12-01T08:00:00', duration_sec: 600 })], 3, now)
    expect(weeks.map((w) => [w.week, w.minutes])).toEqual([['2026-11-30', 10], ['2026-12-07', 0], ['2026-12-14', 0]])
  })

  it('counts sessions that meet the plan target', () => {
    const plan = { sessions_per_week: 2, minutes: 30, intensity: 'easy' as const, activity: 'cycle' as const }
    const sessions = [
      session({ activity: 'cycle', duration_sec: 25 * 60 }), // 80%+ of 30 min counts
      session({ activity: 'cycle', duration_sec: 10 * 60 }), // too short
      session({ activity: 'run', duration_sec: 40 * 60 }), // wrong activity
    ]
    expect(planCardioDone(plan, sessions, now)).toBe(1)
    expect(planCardioDone({ ...plan, activity: undefined }, sessions, now)).toBe(2)
  })
})

describe('timer', () => {
  const t0 = '2026-12-14T08:00:00.000Z'
  const at = (s: number) => new Date(new Date(t0).getTime() + s * 1000)

  it('counts time since the start, less pauses', () => {
    let timer: NonNullable<CardioSession['timer']> = { started_at: t0, paused_ms: 0 }
    expect(elapsedSec(timer, at(60).getTime())).toBe(60)
    timer = pauseTimer(timer, at(60))
    expect(elapsedSec(timer, at(90).getTime())).toBe(60)
    timer = resumeTimer(timer, at(90))
    expect(timer.paused_at).toBeUndefined()
    expect(elapsedSec(timer, at(100).getTime())).toBe(70)
  })

  it('ignores pausing twice or resuming while running', () => {
    const running = { started_at: t0, paused_ms: 0 }
    expect(resumeTimer(running, at(5))).toBe(running)
    const paused = pauseTimer(running, at(10))
    expect(pauseTimer(paused, at(20))).toBe(paused)
  })
})

describe('intervals', () => {
  const iv = { work_sec: 30, rest_sec: 90, rounds: 3 }

  it('has no rest after the last round', () => {
    expect(intervalsTotalSec(iv)).toBe(3 * 30 + 2 * 90)
  })

  it('reports the phase, round and time left', () => {
    expect(intervalPhase(iv, 0)).toEqual({ phase: 'work', round: 1, remaining: 30 })
    expect(intervalPhase(iv, 45)).toEqual({ phase: 'rest', round: 1, remaining: 75 })
    expect(intervalPhase(iv, 125)).toEqual({ phase: 'work', round: 2, remaining: 25 })
    expect(intervalPhase(iv, 270)).toEqual({ phase: 'done', round: 3, remaining: 0 })
  })
})

describe('pace trend', () => {
  it('lists paced sessions of one activity, oldest first', () => {
    const sessions = [
      session({ date: '2026-12-10T08:00:00', distance_m: 5000, duration_sec: 1500 }),
      session({ date: '2026-12-03T08:00:00', distance_m: 5000, duration_sec: 1600 }),
      session({ date: '2026-12-05T08:00:00' }), // no distance
      session({ date: '2026-12-06T08:00:00', activity: 'row', distance_m: 2000, duration_sec: 480 }),
      session({ date: '2026-12-07T08:00:00', activity: 'row', distance_m: 2000, duration_sec: 470 }),
    ]
    expect(paceTrend(sessions, 'run').map((p) => p.pace)).toEqual([320, 300])
    expect(activitiesWithPace(sessions)).toEqual(['run', 'row'])
  })
})

describe('leg day tip', () => {
  const ex = (...muscles: MuscleGroup[]) => muscles.map((muscle_group) => ({ muscle_group }))
  const now = new Date('2026-12-14T18:00:00')
  const legsThisMorning = [{
    date: '2026-12-14T07:00:00',
    status: 'complete' as const,
    exercises: [{ name: 'Back Squat', muscle_group: 'Quads' as const, target_sets: 3, target_reps: '5', target_rir: '2', sets: [] }],
  }]

  it('spots leg days', () => {
    expect(isLegDay(ex('Quads', 'Hamstrings', 'Calves', 'Abs'))).toBe(true)
    expect(isLegDay(ex('Chest', 'Back', 'Shoulders', 'Quads'))).toBe(false)
    expect(isLegDay([])).toBe(false)
  })

  it('warns about hard cardio near leg training only', () => {
    expect(legDayClash(8, legsThisMorning, undefined, now)).toBe(true)
    expect(legDayClash(5, legsThisMorning, undefined, now)).toBe(false)
    const legDay = { exercises: [{ name: 'Leg Press', muscle_group: 'Quads' as const, sets: 3, reps: '10', rir: '1', rest: '2 min' }] }
    expect(legDayClash(8, [], legDay, now)).toBe(true)
    expect(legDayClash(8, legsThisMorning, undefined, new Date('2026-12-16T18:00:00'))).toBe(false)
  })
})
