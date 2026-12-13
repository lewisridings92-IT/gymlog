import { describe, expect, it } from 'vitest'
import { EQUIPMENT } from './options'
import { findExercise } from './exercises'
import { TEMPLATES, templateDays } from './templates'

describe('plan templates', () => {
  it('only names exercises from the library', () => {
    for (const t of TEMPLATES) for (const d of t.days) for (const name of d.exercises) expect(findExercise(name), name).toBeDefined()
  })

  it('uses the template as written with full equipment', () => {
    const t = TEMPLATES.find((x) => x.id === 'upper-lower')!
    const days = templateDays(t, EQUIPMENT, 'hypertrophy')
    expect(days.map((d) => d.day_name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
    expect(days[0].exercises.map((e) => e.name)).toEqual(t.days[0].exercises)
    expect(days[0].exercises[0]).toMatchObject({ sets: 3, reps: '6-10' })
  })

  it('swaps in exercises for the equipment you have, or leaves them out', () => {
    const days = templateDays(TEMPLATES.find((x) => x.id === 'push-pull-legs')!, ['Dumbbell', 'Bodyweight'], 'hypertrophy')
    const names = days.flatMap((d) => d.exercises.map((e) => e.name))
    expect(names).toContain('Dumbbell Bench Press') // for Barbell Bench Press
    expect(names).toContain('Seated DB Shoulder Press') // for Overhead Press
    expect(names.every((n) => ['Dumbbell', 'Bodyweight'].includes(findExercise(n)!.equipment))).toBe(true)
    expect(days.every((d) => new Set(d.exercises.map((e) => e.name)).size === d.exercises.length)).toBe(true)
  })
})
