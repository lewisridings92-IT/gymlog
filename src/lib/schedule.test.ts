import { describe, expect, it } from 'vitest'
import type { LoggedExercise } from '@/db/types'
import { blockStart, blockStatus, deloadExercise, nextDayIndex } from './schedule'

const days = [{ day_name: 'Upper' }, { day_name: 'Lower' }, { day_name: 'Push' }]
const log = (day_name: string, date: string, status: 'complete' | 'in_progress' = 'complete') => ({ day_name, date, status })

describe('next up', () => {
  it('starts with the first day', () => {
    expect(nextDayIndex(days, [])).toBe(0)
    expect(nextDayIndex([], [])).toBe(-1)
  })

  it('follows the most recent finished session and wraps round', () => {
    expect(nextDayIndex(days, [log('Upper', '2026-12-01'), log('Lower', '2026-12-03')])).toBe(2)
    expect(nextDayIndex(days, [log('Push', '2026-12-05'), log('Lower', '2026-12-03')])).toBe(0)
  })

  it('ignores unfinished sessions and days no longer in the plan', () => {
    expect(nextDayIndex(days, [log('Upper', '2026-12-01'), log('Lower', '2026-12-09', 'in_progress'), log('Legs A', '2026-12-10')]))
      .toBe(1)
  })
})

describe('training blocks', () => {
  const start = '2026-12-01T09:00:00Z'
  const at = (iso: string) => new Date(iso)

  it('counts weeks from the start of the block', () => {
    expect(blockStatus(start, 6, at('2026-12-01T10:00:00Z'))).toEqual({ week: 1, weeks: 6, deload: false, over: false })
    expect(blockStatus(start, 6, at('2026-12-08T09:00:00Z')).week).toBe(2)
  })

  it('makes the last week a deload and then reports the block as over', () => {
    expect(blockStatus(start, 4, at('2026-12-23T09:00:00Z'))).toMatchObject({ week: 4, deload: true, over: false })
    expect(blockStatus(start, 4, at('2026-12-30T09:00:00Z'))).toMatchObject({ week: 5, deload: false, over: true })
  })

  it('never reports a week before the first', () => {
    expect(blockStatus(start, 6, at('2026-11-20T00:00:00Z')).week).toBe(1)
  })

  it('uses the restart date when there is one', () => {
    expect(blockStart({ created_at: 'a' })).toBe('a')
    expect(blockStart({ created_at: 'a', block_started_at: 'b' })).toBe('b')
  })

  it('halves the sets and takes 10% off the weight for a deload', () => {
    const ex: LoggedExercise = {
      name: 'Back Squat', muscle_group: 'Quads', target_sets: 5, target_reps: '5', target_rir: '2',
      sets: Array.from({ length: 5 }, () => ({ weight: 100, reps: 0, completed: false })),
    }
    const light = deloadExercise(ex)
    expect(light.target_sets).toBe(3)
    expect(light.sets).toHaveLength(3)
    expect(light.sets[0].weight).toBe(90)
    expect(deloadExercise({ ...ex, target_sets: 1, sets: [{ weight: 0, reps: 0, completed: false }] }).sets).toEqual([
      { weight: 0, reps: 0, completed: false },
    ])
  })
})
