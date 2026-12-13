import { afterEach, describe, expect, it } from 'vitest'
import { EQUIPMENT, MUSCLE_GROUPS } from './options'
import {
  allExercises, alternativesFor, EXERCISES, exercisesFor, findExercise, isTimed, setCustomExercises, validateExerciseName,
} from './exercises'
import { MUSCLE_ORDER } from './generator/rules'

describe('exercise library', () => {
  it('has about 100 exercises', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(100)
  })

  it('has unique names', () => {
    expect(new Set(EXERCISES.map((e) => e.name)).size).toBe(EXERCISES.length)
  })

  it('only uses known equipment and muscle groups', () => {
    for (const e of EXERCISES) {
      expect(EQUIPMENT).toContain(e.equipment)
      expect(MUSCLE_GROUPS).toContain(e.muscle_group)
    }
  })

  it('only credits assisting muscles that the generator plans later', () => {
    for (const e of EXERCISES) {
      for (const m of e.assists) {
        expect(e.compound, e.name).toBe(true)
        expect(MUSCLE_ORDER.indexOf(m), `${e.name} → ${m}`).toBeGreaterThan(MUSCLE_ORDER.indexOf(e.muscle_group))
      }
    }
  })

  it('covers every muscle group with bodyweight alone', () => {
    for (const m of MUSCLE_GROUPS) {
      expect(exercisesFor(m, ['Bodyweight']).length, m).toBeGreaterThan(0)
    }
  })

  it('has a compound lift for each big muscle group with a full gym', () => {
    for (const m of ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes'] as const) {
      expect(exercisesFor(m, EQUIPMENT).some((e) => e.compound), m).toBe(true)
    }
  })
})

describe('exercisesFor', () => {
  it('filters by equipment', () => {
    const names = exercisesFor('Chest', ['Machine']).map((e) => e.name)
    expect(names).toContain('Pec Deck')
    expect(names).not.toContain('Barbell Bench Press')
  })

  it('finds by name', () => {
    expect(findExercise('Lat Pulldown')?.muscle_group).toBe('Back')
    expect(findExercise('Nope')).toBeUndefined()
  })
})

describe('custom exercises', () => {
  afterEach(() => setCustomExercises([]))

  it('can be found, are marked custom and never offered to the generator', () => {
    setCustomExercises([{ name: 'Viking Press', muscle_group: 'Shoulders', equipment: 'Machine', compound: true }])
    expect(findExercise('Viking Press')).toMatchObject({ custom: true, pattern: 'overhead_press', assists: [] })
    expect(allExercises().at(-1)?.name).toBe('Viking Press')
    expect(exercisesFor('Shoulders', ['Machine']).map((e) => e.name)).not.toContain('Viking Press')
  })

  it('can be timed', () => {
    setCustomExercises([{ name: 'Wall Sit', muscle_group: 'Quads', equipment: 'Bodyweight', compound: false, timed: true }])
    expect(isTimed('Wall Sit')).toBe(true)
  })

  it('needs a new, non-empty name', () => {
    setCustomExercises([{ name: 'Viking Press', muscle_group: 'Shoulders', equipment: 'Machine', compound: true }])
    expect(validateExerciseName('Belt Squat Lunge')).toBeNull()
    expect(validateExerciseName(' ')).toMatch(/name/)
    expect(validateExerciseName('back squat')).toMatch(/already in the library/)
    expect(validateExerciseName('viking press')).toMatch(/already in the library/)
  })
})

describe('alternatives', () => {
  it('offers the same movement first, with equipment you have before equipment you do not', () => {
    const alts = alternativesFor('Barbell Bench Press', ['Dumbbell', 'Machine']).map((e) => e.name)
    expect(alts).not.toContain('Barbell Bench Press')
    expect(alts.slice(0, 2)).toEqual(['Dumbbell Bench Press', 'Machine Chest Press'])
    expect(alts.indexOf('Weighted Dips')).toBeLessThan(alts.indexOf('Dumbbell Fly'))
    expect(alts.every((n) => findExercise(n)?.muscle_group === 'Chest')).toBe(true)
  })

  it('leaves out excluded names and unknown exercises', () => {
    expect(alternativesFor('Barbell Bench Press', ['Dumbbell'], ['Dumbbell Bench Press']).map((e) => e.name))
      .not.toContain('Dumbbell Bench Press')
    expect(alternativesFor('Not An Exercise', ['Barbell'])).toEqual([])
  })
})
