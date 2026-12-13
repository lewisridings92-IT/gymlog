import { describe, expect, it } from 'vitest'
import type { PlanExercise } from '@/db/types'
import {
  autoFocus, blankDraft, buildCustomPlan, type CustomPlanDraft, draftFromPlan, MAX_DAYS, move, validateDraft,
} from './customPlan'

const ex = (name: string, muscle_group: PlanExercise['muscle_group'], sets = 3): PlanExercise => ({
  name, muscle_group, sets, reps: '8-10', rir: '1-2', rest: '2 min',
})

function validDraft(): CustomPlanDraft {
  return {
    name: 'Push Pull',
    days: [
      { day_name: 'Push', focus: '', exercises: [ex('Barbell Bench Press', 'Chest'), ex('Overhead Press', 'Shoulders')] },
      { day_name: 'Pull', focus: 'Back day', exercises: [ex('Barbell Row', 'Back')] },
    ],
  }
}

describe('custom plans', () => {
  it('starts with one blank day per training day, within limits', () => {
    expect(blankDraft(4).days.map((d) => d.day_name)).toEqual(['Day 1', 'Day 2', 'Day 3', 'Day 4'])
    expect(blankDraft(0).days).toHaveLength(1)
    expect(blankDraft(20).days).toHaveLength(MAX_DAYS)
  })

  it('clears a focus that was filled in automatically when copying', () => {
    const built = buildCustomPlan(validDraft())
    expect(draftFromPlan(built).days.map((d) => d.focus)).toEqual(['', 'Back day'])
  })

  it('copies a plan without sharing its arrays', () => {
    const source = validDraft()
    const copy = draftFromPlan(source)
    copy.days[0].exercises[0].sets = 9
    expect(source.days[0].exercises[0].sets).toBe(3)
  })

  it('moves items up and down and ignores moves past the ends', () => {
    expect(move(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
    expect(move(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b'])
    const items = ['a', 'b']
    expect(move(items, 0, -1)).toBe(items)
    expect(move(items, 1, 1)).toBe(items)
  })

  it('names the focus from the muscles trained', () => {
    expect(autoFocus([])).toBe('')
    expect(autoFocus([ex('A', 'Chest'), ex('B', 'Chest')])).toBe('Chest')
    expect(autoFocus([ex('A', 'Chest'), ex('B', 'Shoulders'), ex('C', 'Triceps')])).toBe('Chest, Shoulders & Triceps')
    expect(autoFocus(['Chest', 'Back', 'Quads', 'Hamstrings', 'Abs'].map((m, i) => ex(String(i), m as PlanExercise['muscle_group']))))
      .toBe('Chest, Back, Quads +2')
  })

  it('accepts a complete draft', () => {
    expect(validateDraft(validDraft())).toBeNull()
  })

  it('explains what is missing', () => {
    const d = validDraft
    expect(validateDraft({ ...d(), name: '  ' })).toMatch(/name/)
    expect(validateDraft({ ...d(), days: [] })).toMatch(/at least one day/)

    const noExercises = d()
    noExercises.days[1].exercises = []
    expect(validateDraft(noExercises)).toBe('Add at least one exercise to Pull')

    const sameName = d()
    sameName.days[1].day_name = 'push '
    expect(validateDraft(sameName)).toMatch(/Two days are called/)

    const unnamed = d()
    unnamed.days[0].day_name = ''
    expect(validateDraft(unnamed)).toBe('Day 1 needs a name')

    const noSets = d()
    noSets.days[0].exercises[0].sets = 0
    expect(validateDraft(noSets)).toMatch(/Barbell Bench Press on Push needs 1–10 sets/)

    const noReps = d()
    noReps.days[0].exercises[1].reps = ' '
    expect(validateDraft(noReps)).toMatch(/Overhead Press on Push needs a rep target/)
  })

  it('builds an active custom plan and fills in blank focus lines', () => {
    const now = new Date('2026-12-13T10:00:00Z')
    const plan = buildCustomPlan({ ...validDraft(), name: ' Push Pull ' }, now)
    expect(plan).toMatchObject({
      name: 'Push Pull',
      block_type: 'Custom',
      status: 'active',
      source: 'custom',
      created_at: now.toISOString(),
      summary: 'Your own plan: 2 days, 3 exercises.',
    })
    expect(plan.days.map((d) => d.focus)).toEqual(['Chest & Shoulders', 'Back day'])
  })

  it('drops the generator heavy/volume label from copied days', () => {
    const draft = validDraft()
    draft.days[0].kind = 'volume'
    expect(buildCustomPlan(draft).days[0]).not.toHaveProperty('kind')
  })
})
