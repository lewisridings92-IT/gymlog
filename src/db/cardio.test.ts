import { beforeEach, describe, expect, it } from 'vitest'
import {
  completedCardio, deleteCardio, finishCardio, getCardioInProgress, importWorkouts, logCardio, setCardioPaused, startCardio,
} from './cardio'
import { db } from './db'

beforeEach(async () => {
  await db.cardio.clear()
})

describe('cardio sessions', () => {
  it('logs a finished session without storing empty details', async () => {
    const id = await logCardio({
      date: '2026-12-14T07:00:00Z', activity: 'run', duration_sec: 1800, distance_m: 5000, effort: 6, avg_hr: 0, note: '  ',
    })
    const saved = await db.cardio.get(id)
    expect(saved).toEqual({ id, date: '2026-12-14T07:00:00Z', activity: 'run', status: 'complete', duration_sec: 1800, distance_m: 5000, effort: 6 })
    expect(await completedCardio()).toHaveLength(1)
  })

  it('refuses a session with no duration', async () => {
    await expect(logCardio({ date: '2026-12-14', activity: 'row', duration_sec: 0 })).rejects.toThrow(/how long/)
  })

  it('runs one timer at a time and finishes it with the time on the clock', async () => {
    const start = new Date('2026-12-14T07:00:00Z')
    const session = await startCardio('row', { finisher_for: 'Upper A' }, start)
    expect(await startCardio('run')).toMatchObject({ id: session.id, activity: 'row' })
    expect(await getCardioInProgress()).toMatchObject({ status: 'in_progress', finisher_for: 'Upper A' })

    const paused = await setCardioPaused(session, true, new Date('2026-12-14T07:10:00Z'))
    const resumed = await setCardioPaused(paused, false, new Date('2026-12-14T07:12:00Z'))
    const done = await finishCardio(resumed, { distance_m: 2000, effort: 8 }, undefined, new Date('2026-12-14T07:20:00Z'))

    expect(done).toMatchObject({ status: 'complete', duration_sec: 18 * 60, distance_m: 2000, effort: 8, finisher_for: 'Upper A' })
    expect(done).not.toHaveProperty('timer')
    expect(await getCardioInProgress()).toBeNull()
  })

  it('lets the finish form correct the time', async () => {
    const session = await startCardio('cycle')
    const done = await finishCardio(session, {}, 45 * 60)
    expect(done.duration_sec).toBe(2700)
  })

  it('deletes a session', async () => {
    const id = await logCardio({ date: '2026-12-14', activity: 'walk', duration_sec: 600 })
    await deleteCardio(id)
    expect(await db.cardio.count()).toBe(0)
  })

  it('saves imported Apple Health workouts as finished sessions', async () => {
    const count = await importWorkouts([
      { start: '2026-12-14T07:30:00.000Z', activity: 'run', duration_sec: 1950, distance_m: 5100, avg_hr: 152, appleType: 'Outdoor Run', strength: false },
      { start: '2026-12-13T07:30:00.000Z', activity: 'hiit', duration_sec: 900, appleType: 'HIIT', strength: false },
    ])
    expect(count).toBe(2)
    const saved = await completedCardio()
    expect(saved.find((s) => s.activity === 'run')).toMatchObject({
      status: 'complete', distance_m: 5100, avg_hr: 152, source: { app: 'apple_health', type: 'Outdoor Run' },
    })
    expect(saved.find((s) => s.activity === 'hiit')).not.toHaveProperty('distance_m')
  })
})
