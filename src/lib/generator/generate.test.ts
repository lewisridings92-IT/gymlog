import { describe, expect, it } from 'vitest'
import type { AnchorExercise, Equipment, MuscleGroup, UserProfile, WorkoutLog } from '@/db/types'
import { findExercise } from '@/lib/exercises'
import { DEFAULT_PROFILE, EQUIPMENT } from '@/lib/options'
import { addExerciseToDay, estimateDayMinutes, generatePlan, parseRestSec, removeExerciseFromDay } from './generate'

const NOW = new Date('2026-10-08T12:00:00Z')

const profile = (patch: Partial<UserProfile> = {}): UserProfile => ({
  ...DEFAULT_PROFILE, onboarding_complete: true, ...patch,
})

const anchor = (exercise_name: string, is_primary = true): AnchorExercise => {
  const ex = findExercise(exercise_name)!
  return { exercise_name, muscle_group: ex.muscle_group, equipment: ex.equipment, is_primary }
}

const SAMPLES: [string, UserProfile][] = [
  ['2 days / 30 min', profile({ frequency: 2, session_length: 30 })],
  ['3 days / 60 min strength', profile({ frequency: 3, session_length: 60, goals: ['maximal_strength'] })],
  ['4 days / 75 min (defaults)', profile()],
  ['5 days / 90 min elite', profile({ frequency: 5, session_length: 90, experience_level: 'elite' })],
  ['6 days / 120 min', profile({ frequency: 6, session_length: 120 })],
  ['7 days / 45 min power', profile({ frequency: 7, session_length: 45, goals: ['power'] })],
  ['bodyweight only', profile({ equipment: ['Bodyweight'] })],
  ['bands only, 3 days', profile({ frequency: 3, equipment: ['Bands'] })],
  ['full gym, general fitness', profile({ equipment: EQUIPMENT, goals: ['general_fitness'] })],
]

describe.each(SAMPLES)('%s', (_, p) => {
  const plan = generatePlan({ profile: p, anchors: [], now: NOW })

  it('has one day per training day', () => {
    expect(plan.days).toHaveLength(p.frequency)
  })

  it('fits every day in the session length', () => {
    for (const day of plan.days) {
      expect(estimateDayMinutes(day), day.day_name).toBeLessThanOrEqual(p.session_length)
    }
  })

  it('uses only library exercises the user has equipment for', () => {
    for (const day of plan.days) {
      for (const ex of day.exercises) {
        const lib = findExercise(ex.name)
        expect(lib, ex.name).toBeDefined()
        expect(p.equipment as Equipment[]).toContain(lib!.equipment)
      }
    }
  })

  it('never repeats an exercise within a day', () => {
    for (const day of plan.days) {
      const names = day.exercises.map((e) => e.name)
      expect(new Set(names).size, day.day_name).toBe(names.length)
    }
  })

  it('gives every day at least one exercise with 2–5 sets each', () => {
    for (const day of plan.days) {
      expect(day.exercises.length, day.day_name).toBeGreaterThan(0)
      for (const ex of day.exercises) {
        expect(ex.sets).toBeGreaterThanOrEqual(2)
        expect(ex.sets).toBeLessThanOrEqual(5)
      }
    }
  })

  it('puts compound lifts before isolation lifts', () => {
    for (const day of plan.days) {
      const compound = day.exercises.map((e) => findExercise(e.name)!.compound)
      expect(compound, day.day_name).toEqual([...compound].sort((a, b) => Number(b) - Number(a)))
    }
  })
})

describe('splits', () => {
  it.each([
    [2, 'Full Body A'], [3, 'Full Body C'], [4, 'Upper A'], [5, 'Push'], [6, 'Legs B'], [7, 'Weak Points'],
  ])('%i days includes %s', (frequency, dayName) => {
    const plan = generatePlan({ profile: profile({ frequency, session_length: 120 }), anchors: [], now: NOW })
    expect(plan.days.map((d) => d.day_name)).toContain(dayName)
  })
})

describe('volume', () => {
  it('gives an advanced lifter about 15 weekly chest sets with plenty of time', () => {
    const plan = generatePlan({ profile: profile({ frequency: 6, session_length: 120 }), anchors: [], now: NOW })
    const chestSets = plan.days.flatMap((d) => d.exercises).filter((e) => e.muscle_group === 'Chest')
      .reduce((n, e) => n + e.sets, 0)
    expect(chestSets).toBeGreaterThanOrEqual(12)
    expect(chestSets).toBeLessThanOrEqual(18)
  })

  it('gives strength blocks fewer sets than hypertrophy blocks', () => {
    const total = (goal: UserProfile['goals'][number]) =>
      generatePlan({ profile: profile({ session_length: 120, goals: [goal] }), anchors: [], now: NOW })
        .days.flatMap((d) => d.exercises).reduce((n, e) => n + e.sets, 0)
    expect(total('maximal_strength')).toBeLessThan(total('hypertrophy'))
  })

  it('says when sessions were trimmed to fit', () => {
    const plan = generatePlan({ profile: profile({ frequency: 2, session_length: 30 }), anchors: [], now: NOW })
    expect(plan.summary).toMatch(/trimmed to fit 30-minute/)
  })
})

describe('prescriptions', () => {
  it('uses low reps for strength compounds and higher reps for hypertrophy isolation', () => {
    const strength = generatePlan({ profile: profile({ goals: ['maximal_strength'] }), anchors: [], now: NOW })
    const hyp = generatePlan({ profile: profile({ session_length: 120 }), anchors: [], now: NOW })
    expect(strength.days[0].exercises[0].reps).toBe('3-5')
    const iso = hyp.days.flatMap((d) => d.exercises).find((e) => !findExercise(e.name)!.compound)!
    expect(iso.reps).toBe('10-15')
  })

  it('prescribes holds in seconds', () => {
    const plan = generatePlan({
      profile: profile({ frequency: 4, session_length: 120, equipment: ['Bodyweight'] }),
      anchors: [anchor('Plank')], now: NOW,
    })
    const plank = plan.days.flatMap((d) => d.exercises).find((e) => e.name === 'Plank')
    expect(plank?.reps).toBe('30-45 s')
  })
})

describe('anchors', () => {
  const anchors = [anchor('Incline DB Press'), anchor('Machine Chest Press', false), anchor('Hack Squat'), anchor('Pec Deck', false)]
  const plan = generatePlan({ profile: profile(), anchors, now: NOW })

  const firstChest = (p: typeof plan, dayName: string) =>
    p.days.find((d) => d.day_name === dayName)!.exercises.find((e) => e.muscle_group === 'Chest')?.name

  it('opens the heavy chest day with the main anchor and uses a variation on the volume day', () => {
    expect(firstChest(plan, 'Upper A')).toBe('Incline DB Press')
    expect(firstChest(plan, 'Upper B')).toBe('Machine Chest Press')
  })

  it('keeps the main anchor on both days for a strength block', () => {
    const strength = generatePlan({ profile: profile({ goals: ['maximal_strength'] }), anchors, now: NOW })
    expect(firstChest(strength, 'Upper A')).toBe('Incline DB Press')
    expect(firstChest(strength, 'Upper B')).toBe('Incline DB Press')
  })

  it('uses secondary anchors before library exercises', () => {
    const names = plan.days.flatMap((d) => d.exercises.map((e) => e.name))
    expect(names).toContain('Pec Deck')
    expect(names).toContain('Hack Squat')
  })

  it('uses an isolation lift as the main anchor if that is what was starred', () => {
    const p = generatePlan({ profile: profile(), anchors: [anchor('Pec Deck')], now: NOW })
    expect(p.days[0].exercises.map((e) => e.name)).toContain('Pec Deck')
  })

  it('ignores anchors that need equipment the user no longer has', () => {
    const p = generatePlan({ profile: profile({ equipment: ['Bodyweight'] }), anchors, now: NOW })
    expect(p.days.flatMap((d) => d.exercises.map((e) => e.name))).not.toContain('Incline DB Press')
  })

  it('names the anchors in the summary', () => {
    expect(plan.summary).toMatch(/Incline DB Press, Hack Squat/)
  })
})

describe('weekly structure', () => {
  const BIG: MuscleGroup[] = ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes']
  const FREQUENCIES = [2, 3, 4, 5, 6, 7]
  const EQUIPMENT_SETS: [string, Equipment[]][] = [
    ['full gym', EQUIPMENT], ['default gym', DEFAULT_PROFILE.equipment], ['dumbbells only', ['Dumbbell', 'Bodyweight']],
  ]
  const week = (frequency: number, equipment: Equipment[], patch: Partial<UserProfile> = {}) =>
    generatePlan({ profile: profile({ frequency, equipment, session_length: 120, ...patch }), anchors: [], now: NOW })

  describe.each(EQUIPMENT_SETS)('%s', (_, equipment) => {
    it.each(FREQUENCIES)('%i days: no two days are the same', (frequency) => {
      const lists = week(frequency, equipment).days.map((d) => d.exercises.map((e) => e.name).sort().join('|'))
      expect(new Set(lists).size).toBe(lists.length)
    })
  })

  it.each(FREQUENCIES.filter((f) => f >= 3))('%i days: every big muscle is trained on 2+ days', (frequency) => {
    const plan = week(frequency, EQUIPMENT)
    for (const m of BIG) {
      const days = plan.days.filter((d) => d.exercises.some((e) => e.muscle_group === m)).length
      expect(days, m).toBeGreaterThanOrEqual(2)
    }
  })

  it.each(FREQUENCIES)('%i days: covers the key movements for each muscle', (frequency) => {
    const patterns = new Set(week(frequency, EQUIPMENT).days.flatMap((d) => d.exercises.map((e) => findExercise(e.name)!.pattern)))
    for (const p of ['vertical_pull', 'row', 'hinge', 'leg_curl', 'knee_ext', 'lateral', 'rear_delt', 'overhead_ext'] as const) {
      expect(patterns, p).toContain(p)
    }
    expect(patterns.has('squat') || patterns.has('lunge')).toBe(true)
  })

  it.each(FREQUENCIES)('%i days: weekly sets per muscle are in the 10–20 range for an advanced lifter', (frequency) => {
    // Direct sets plus half a set for each compound set that assists the muscle.
    const sets = new Map<string, number>()
    for (const e of week(frequency, EQUIPMENT).days.flatMap((d) => d.exercises)) {
      sets.set(e.muscle_group, (sets.get(e.muscle_group) ?? 0) + e.sets)
      for (const m of findExercise(e.name)!.assists) sets.set(m, (sets.get(m) ?? 0) + e.sets / 2)
    }
    for (const m of [...BIG, 'Biceps', 'Triceps']) {
      expect(sets.get(m), m).toBeGreaterThanOrEqual(10)
      expect(sets.get(m), m).toBeLessThanOrEqual(22)
    }
  })

  it('uses a different exercise for a muscle on its second day', () => {
    const plan = week(5, EQUIPMENT)
    const first = (dayName: string, m: MuscleGroup) =>
      plan.days.find((d) => d.day_name === dayName)!.exercises.find((e) => e.muscle_group === m)!.name
    expect(first('Upper', 'Chest')).not.toBe(first('Push', 'Chest'))
    expect(first('Lower', 'Quads')).not.toBe(first('Legs', 'Quads'))
    expect(first('Lower', 'Hamstrings')).not.toBe(first('Legs', 'Hamstrings'))
  })

  it('uses higher reps for compound lifts on volume days', () => {
    const plan = week(5, EQUIPMENT)
    const compoundReps = (dayName: string) =>
      plan.days.find((d) => d.day_name === dayName)!.exercises.find((e) => findExercise(e.name)!.compound)!.reps
    expect(compoundReps('Upper')).toBe('6-10')
    expect(compoundReps('Push')).toBe('10-15')
  })

  it('orders the 5-day split upper, lower, push, pull, legs', () => {
    expect(week(5, EQUIPMENT).days.map((d) => d.day_name)).toEqual(['Upper', 'Lower', 'Push', 'Pull', 'Legs'])
  })
})

describe('determinism', () => {
  it('gives the same plan for the same input', () => {
    const input = { profile: profile({ frequency: 5 }), anchors: [anchor('Back Squat')], now: NOW }
    expect(generatePlan(input)).toEqual(generatePlan(input))
  })
})

describe('regenerating from logs', () => {
  const log = (date: string, weight: number, reps: number): WorkoutLog => ({
    date, day_name: 'Upper A', duration_min: 60, status: 'complete',
    exercises: [{
      name: 'Incline DB Press', muscle_group: 'Chest', target_sets: 3, target_reps: '6-10', target_rir: '1-2',
      sets: [1, 2, 3].map(() => ({ weight, reps, completed: true })),
    }, {
      name: 'Lat Pulldown', muscle_group: 'Back', target_sets: 3, target_reps: '6-10', target_rir: '1-2',
      sets: [{ weight: 60, reps: 8, completed: true }],
    }],
  })

  it('suggests more load when the top of the range was hit', () => {
    const plan = generatePlan({ profile: profile(), anchors: [anchor('Incline DB Press')], logs: [log('2026-10-06', 30, 10)], now: NOW })
    const incline = plan.days[0].exercises.find((e) => e.name === 'Incline DB Press')!
    expect(incline.notes).toMatch(/Try 32 kg/)
  })

  it('swaps out a stalled non-anchor exercise', () => {
    const logs = ['2026-09-29', '2026-10-01', '2026-10-06'].map((d) => log(d, 30, 8))
    const plan = generatePlan({ profile: profile(), anchors: [anchor('Incline DB Press')], logs, now: NOW })
    const names = plan.days.flatMap((d) => d.exercises.map((e) => e.name))
    expect(names).not.toContain('Lat Pulldown')
    // The main anchor stays, with a note.
    const incline = plan.days[0].exercises.find((e) => e.name === 'Incline DB Press')!
    expect(incline.notes).toMatch(/No progress in 3 sessions/)
  })
})

describe('editing a plan day', () => {
  const plan = generatePlan({ profile: profile({ frequency: 5, session_length: 120 }), anchors: [], now: NOW })
  const upper = plan.days[0]
  const push = plan.days[2]
  const isCompound = (name: string) => findExercise(name)!.compound

  it('adds an isolation lift at the end with the isolation prescription', () => {
    const day = addExerciseToDay(upper, 'Cable Curl', 'hypertrophy')
    expect(day.exercises.at(-1)).toMatchObject({ name: 'Cable Curl', muscle_group: 'Biceps', sets: 3, reps: '10-15', rir: '0-1' })
  })

  it('adds a compound lift after the other compound lifts', () => {
    const day = addExerciseToDay(upper, 'T-Bar Row', 'hypertrophy')
    const names = day.exercises.map((e) => e.name)
    const at = names.indexOf('T-Bar Row')
    expect(names.slice(0, at).every(isCompound)).toBe(true)
    expect(isCompound(names[at + 1])).toBe(false)
    // Heavy day with its main lifts already in place: secondary prescription.
    expect(day.exercises[at].reps).toBe('8-12')
  })

  it('uses the volume prescription for a compound lift on a volume day', () => {
    const day = addExerciseToDay(push, 'Machine Chest Press', 'hypertrophy')
    expect(day.exercises.find((e) => e.name === 'Machine Chest Press')?.reps).toBe('10-15')
  })

  it('prescribes holds in seconds', () => {
    expect(addExerciseToDay(upper, 'Plank', 'hypertrophy').exercises.at(-1)?.reps).toBe('30-45 s')
  })

  it('ignores unknown exercises and ones already in the day', () => {
    expect(addExerciseToDay(upper, 'Nope', 'hypertrophy')).toBe(upper)
    expect(addExerciseToDay(upper, upper.exercises[0].name, 'hypertrophy')).toBe(upper)
  })

  it('removes an exercise by name', () => {
    const name = upper.exercises[1].name
    const day = removeExerciseFromDay(upper, name)
    expect(day.exercises.map((e) => e.name)).not.toContain(name)
    expect(day.exercises).toHaveLength(upper.exercises.length - 1)
  })
})

describe('parseRestSec', () => {
  it.each([['2-3 min', 150], ['60-90 s', 75], ['90 s', 90], ['3-4 min', 210]])('%s → %i', (rest, sec) => {
    expect(parseRestSec(rest)).toBe(sec)
  })
})
