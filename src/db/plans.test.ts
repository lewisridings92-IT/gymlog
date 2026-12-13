import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_PROFILE } from '@/lib/options'
import { replaceAnchors } from './anchors'
import { db } from './db'
import {
  addPlanExercise, generateAndSavePlan, getActivePlan, isCustomPlan, recentLogs, refreshGeneratedPlan, removePlanExercise,
  countSessionsNamed, renameActivePlan, renamePlanDay, renameSessions, restartBlock, restorePlanExercise, saveCustomPlan, setDayFinisher, setPlanCardio,
} from './plans'
import { saveProfile } from './profile'

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('plans', () => {
  it('refuses to generate before onboarding', async () => {
    await expect(generateAndSavePlan()).rejects.toThrow(/onboarding/)
  })

  it('keeps exactly one active plan and archives the old one', async () => {
    await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
    const first = await generateAndSavePlan()
    await replaceAnchors({ Quads: ['Hack Squat'] })
    const second = await generateAndSavePlan()

    expect(await db.plans.where('status').equals('active').count()).toBe(1)
    expect((await getActivePlan())?.id).toBe(second.id)
    expect((await db.plans.get(first.id!))?.status).toBe('archived')
    expect(second.days.flatMap((d) => d.exercises.map((e) => e.name))).toContain('Hack Squat')
  })

  it('adds and removes exercises on the active plan', async () => {
    await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
    const plan = await generateAndSavePlan()
    const names = async (day: number) => (await getActivePlan())!.days[day].exercises.map((e) => e.name)

    await addPlanExercise(plan.id!, 1, 'Cable Curl')
    expect(await names(1)).toContain('Cable Curl')
    expect(await names(0)).toEqual(plan.days[0].exercises.map((e) => e.name))

    await removePlanExercise(plan.id!, 1, 'Cable Curl')
    expect(await names(1)).toEqual(plan.days[1].exercises.map((e) => e.name))
  })

  describe('custom plans', () => {
    const draft = () => ({
      name: 'My split',
      days: [{
        day_name: 'Legs', focus: '',
        exercises: [{ name: 'Hack Squat', muscle_group: 'Quads' as const, sets: 4, reps: '6-8', rir: '1', rest: '3 min' }],
      }],
    })

    it('saves a custom plan as the active plan and archives the generated one', async () => {
      await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
      const generated = await generateAndSavePlan()
      const id = await saveCustomPlan(draft())

      const active = await getActivePlan()
      expect(active?.id).toBe(id)
      expect(isCustomPlan(active)).toBe(true)
      expect(active?.days[0]).toMatchObject({ day_name: 'Legs', focus: 'Quads' })
      expect((await db.plans.get(generated.id!))?.status).toBe('archived')
    })

    it('updates the active custom plan in place when editing it', async () => {
      const id = await saveCustomPlan(draft())
      const created = (await db.plans.get(id))!.created_at
      const edited = draft()
      edited.name = 'Renamed'
      edited.days[0].exercises[0].sets = 5

      expect(await saveCustomPlan(edited, id)).toBe(id)
      expect(await db.plans.count()).toBe(1)
      expect(await db.plans.get(id)).toMatchObject({ name: 'Renamed', created_at: created })
      expect((await db.plans.get(id))!.days[0].exercises[0].sets).toBe(5)
    })

    it('saves a customised generated plan as a new plan', async () => {
      await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
      const generated = await generateAndSavePlan()
      const id = await saveCustomPlan(draft(), generated.id)
      expect(id).not.toBe(generated.id)
      expect((await db.plans.get(generated.id!))).toMatchObject({ status: 'archived', source: 'generated' })
    })

    it('adds exercises to the end of a custom day', async () => {
      const id = await saveCustomPlan(draft())
      await addPlanExercise(id, 0, 'Leg Extension')
      // A generated plan would put this compound lift before the isolation lift.
      await addPlanExercise(id, 0, 'Back Squat')
      expect((await getActivePlan())!.days[0].exercises.map((e) => e.name)).toEqual(['Hack Squat', 'Leg Extension', 'Back Squat'])
    })

    it('refuses an invalid plan', async () => {
      await expect(saveCustomPlan({ name: 'Empty', days: [] })).rejects.toThrow(/at least one day/)
      expect(await db.plans.count()).toBe(0)
    })

    it('leaves a custom plan alone when the profile changes', async () => {
      await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
      const id = await saveCustomPlan(draft())
      await refreshGeneratedPlan()
      expect((await getActivePlan())?.id).toBe(id)
    })

    it('rebuilds a generated plan when the profile changes', async () => {
      await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
      const first = await generateAndSavePlan()
      await refreshGeneratedPlan()
      expect((await getActivePlan())?.id).not.toBe(first.id)
    })
  })

  describe('renaming', () => {
    it('renames a generated day and keeps the name when regenerating', async () => {
      await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
      const plan = await generateAndSavePlan()
      const original = plan.days[0].day_name
      await renamePlanDay(plan.id!, 0, 'Upper')
      await renameActivePlan(plan.id!, 'Winter block')

      const regenerated = await generateAndSavePlan()
      expect(regenerated.id).not.toBe(plan.id)
      expect(regenerated.name).toBe('Winter block')
      expect(regenerated.days[0]).toMatchObject({ day_name: 'Upper', generated_name: original })
      expect(regenerated.days[1].day_name).toBe(plan.days[1].day_name)
    })

    it('refuses a duplicate or empty day name', async () => {
      await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
      const plan = await generateAndSavePlan()
      await expect(renamePlanDay(plan.id!, 0, plan.days[1].day_name)).rejects.toThrow(/already called/)
      await expect(renamePlanDay(plan.id!, 0, ' ')).rejects.toThrow(/name/)
      await expect(renameActivePlan(plan.id!, '')).rejects.toThrow(/name/)
      expect((await getActivePlan())!.days[0].day_name).toBe(plan.days[0].day_name)
    })

    it('renames a day of a custom plan', async () => {
      const id = await saveCustomPlan({
        name: 'Mine',
        days: [{ day_name: 'Push', focus: '', exercises: [{ name: 'Overhead Press', muscle_group: 'Shoulders', sets: 3, reps: '5', rir: '2', rest: '3 min' }] }],
      })
      await renamePlanDay(id, 0, 'Shoulders')
      expect((await getActivePlan())!.days[0]).toMatchObject({ day_name: 'Shoulders' })
      expect((await getActivePlan())!.days[0]).not.toHaveProperty('generated_name')
    })
  })

  it('puts a removed exercise back where it was', async () => {
    await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
    const plan = await generateAndSavePlan()
    const names = plan.days[0].exercises.map((e) => e.name)
    const removed = await removePlanExercise(plan.id!, 0, names[1])
    expect(removed).toMatchObject({ at: 1, exercise: { name: names[1] } })
    await restorePlanExercise(plan.id!, 0, removed!.exercise, removed!.at)
    expect((await getActivePlan())!.days[0].exercises.map((e) => e.name)).toEqual(names)
    // Restoring twice doesn't duplicate it.
    await restorePlanExercise(plan.id!, 0, removed!.exercise, removed!.at)
    expect((await getActivePlan())!.days[0].exercises).toHaveLength(names.length)
  })

  it('restarts the training block', async () => {
    await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
    const plan = await generateAndSavePlan()
    await restartBlock(plan.id!, new Date('2027-01-04T08:00:00Z'))
    expect((await getActivePlan())!.block_started_at).toBe('2027-01-04T08:00:00.000Z')
  })

  it('counts and renames past sessions logged under a day name', async () => {
    await db.logs.bulkAdd([
      { date: '2026-12-01', day_name: 'Pull A', duration_min: 60, status: 'complete', exercises: [] },
      { date: '2026-12-04', day_name: 'Pull A', duration_min: 60, status: 'complete', exercises: [] },
      { date: '2026-12-05', day_name: 'Legs A', duration_min: 60, status: 'complete', exercises: [] },
    ])
    expect(await countSessionsNamed('Pull A')).toBe(2)
    expect(await renameSessions('Pull A', 'Pull')).toBe(2)
    expect((await db.logs.toArray()).map((l) => l.day_name)).toEqual(['Pull', 'Pull', 'Legs A'])
  })

  describe('cardio in the plan', () => {
    it('sets and removes the weekly target and day finishers', async () => {
      await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
      const plan = await generateAndSavePlan()
      await setPlanCardio(plan.id!, { sessions_per_week: 2, minutes: 30, intensity: 'easy', activity: 'cycle' })
      await setDayFinisher(plan.id!, 0, { activity: 'row', minutes: 10, intensity: 'moderate' })
      let active = (await getActivePlan())!
      expect(active.cardio).toMatchObject({ sessions_per_week: 2, activity: 'cycle' })
      expect(active.days[0].finisher).toEqual({ activity: 'row', minutes: 10, intensity: 'moderate' })

      await setPlanCardio(plan.id!, undefined)
      await setDayFinisher(plan.id!, 0, undefined)
      active = (await getActivePlan())!
      expect(active.cardio).toBeUndefined()
      expect(active.days[0]).not.toHaveProperty('finisher')
    })

    it('keeps the target and finishers when the plan is regenerated or customised', async () => {
      await saveProfile({ ...DEFAULT_PROFILE, onboarding_complete: true })
      const plan = await generateAndSavePlan()
      await setPlanCardio(plan.id!, { sessions_per_week: 3, minutes: 20, intensity: 'hard' })
      await setDayFinisher(plan.id!, 1, { activity: 'cycle', minutes: 10, intensity: 'easy' })

      const regenerated = await generateAndSavePlan()
      expect(regenerated.cardio).toMatchObject({ sessions_per_week: 3 })
      expect(regenerated.days[1].finisher).toMatchObject({ activity: 'cycle' })

      const customId = await saveCustomPlan({ name: 'Mine', days: regenerated.days }, regenerated.id)
      const custom = (await db.plans.get(customId))!
      expect(custom.cardio).toMatchObject({ sessions_per_week: 3 })
      expect(custom.days[1].finisher).toMatchObject({ activity: 'cycle' })
    })
  })

  it('returns recent completed logs, newest first', async () => {
    await db.logs.bulkAdd(
      ['2026-10-01', '2026-10-03', '2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09'].map((date) => ({
        date, day_name: 'A', duration_min: 60, status: 'complete' as const, exercises: [],
      })),
    )
    await db.logs.add({ date: '2026-10-10', day_name: 'A', duration_min: 0, status: 'in_progress', exercises: [] })
    const logs = await recentLogs()
    expect(logs.map((l) => l.date)).toEqual(['2026-10-09', '2026-10-08', '2026-10-07', '2026-10-06', '2026-10-05', '2026-10-03'])
  })
})
