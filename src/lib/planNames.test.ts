import { describe, expect, it } from 'vitest'
import type { PlanDay, WorkoutPlan } from '@/db/types'
import { carryOverNames, renameDay, renamePlan, validateDayName, validatePlanName } from './planNames'

const day = (day_name: string, generated_name?: string): PlanDay => ({
  day_name, focus: '', exercises: [], ...(generated_name && { generated_name }),
})

const plan = (name: string, days: PlanDay[], generated_name?: string): Omit<WorkoutPlan, 'id'> => ({
  name, block_type: 'Hypertrophy', summary: '', status: 'active', created_at: '2026-12-13T00:00:00Z',
  source: 'generated', days, ...(generated_name && { generated_name }),
})

describe('plan names', () => {
  it('checks day names', () => {
    expect(validateDayName('Upper', ['Lower'])).toBeNull()
    expect(validateDayName('  ', [])).toMatch(/name/)
    expect(validateDayName('x'.repeat(31), [])).toMatch(/30 characters/)
    expect(validateDayName(' lower ', ['Lower'])).toBe('Another day is already called "lower"')
  })

  it('checks plan names', () => {
    expect(validatePlanName('My block')).toBeNull()
    expect(validatePlanName('')).toMatch(/name/)
    expect(validatePlanName('x'.repeat(61))).toMatch(/60 characters/)
  })

  it('remembers the generator name when renaming a generated day', () => {
    const renamed = renameDay(day('Upper A'), ' Upper ', true)
    expect(renamed).toMatchObject({ day_name: 'Upper', generated_name: 'Upper A' })
    // A second rename keeps the original generator name.
    expect(renameDay(renamed, 'Top half', true)).toMatchObject({ day_name: 'Top half', generated_name: 'Upper A' })
    // Renaming back forgets the rename.
    expect(renameDay(renamed, 'Upper A', true)).not.toHaveProperty('generated_name')
  })

  it('renames a custom day without remembering anything', () => {
    expect(renameDay(day('Push'), 'Chest day', false)).toEqual(day('Chest day'))
  })

  it('renames plans the same way', () => {
    expect(renamePlan({ name: 'Upper/lower · Hypertrophy' }, 'Winter block', true))
      .toEqual({ name: 'Winter block', generated_name: 'Upper/lower · Hypertrophy' })
    expect(renamePlan({ name: 'Winter block', generated_name: 'Upper/lower · Hypertrophy' }, 'Upper/lower · Hypertrophy', true))
      .toEqual({ name: 'Upper/lower · Hypertrophy', generated_name: undefined })
    expect(renamePlan({ name: 'Mine' }, 'Still mine', false)).toEqual({ name: 'Still mine', generated_name: undefined })
  })

  it('carries renamed days and the plan name over to a regenerated plan', () => {
    const previous = plan('Winter block', [day('Upper', 'Upper A'), day('Lower A'), day('Upper 2', 'Upper B')], 'Upper/lower · Hypertrophy')
    const next = carryOverNames(previous, plan('Upper/lower · Hypertrophy', [day('Upper A'), day('Lower A'), day('Upper B'), day('Lower B')]))
    expect(next.name).toBe('Winter block')
    expect(next.generated_name).toBe('Upper/lower · Hypertrophy')
    expect(next.days.map((d) => [d.day_name, d.generated_name])).toEqual([
      ['Upper', 'Upper A'], ['Lower A', undefined], ['Upper 2', 'Upper B'], ['Lower B', undefined],
    ])
  })

  it('keeps generator names when the split changes or a name would clash', () => {
    const previous = plan('Winter block', [day('Lower B', 'Upper A')], 'Upper/lower · Hypertrophy')
    const next = carryOverNames(previous, plan('Push/pull/legs · Hypertrophy', [day('Upper A'), day('Lower B')]))
    expect(next.name).toBe('Push/pull/legs · Hypertrophy')
    expect(next.days.map((d) => d.day_name)).toEqual(['Upper A', 'Lower B'])
  })

  it('does nothing without a previous plan', () => {
    const next = plan('A', [day('Upper A')])
    expect(carryOverNames(null, next)).toBe(next)
  })
})
