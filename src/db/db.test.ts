import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { applySchema, db, getSetting, setSetting } from './db'
import type { WorkoutPlan } from './types'

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('local database', () => {
  it('saves and reads a workout log', async () => {
    const id = await db.logs.add({
      date: '2026-10-08T10:00:00Z', day_name: 'Upper A', duration_min: 62, status: 'complete',
      exercises: [{ name: 'Barbell Bench Press', muscle_group: 'Chest', target_sets: 3,
        target_reps: '6-8', target_rir: '1-2', sets: [{ weight: 90, reps: 8, completed: true }] }],
    })
    const log = await db.logs.get(id)
    expect(log?.exercises[0].sets[0].weight).toBe(90)
  })

  it('queries logs by status', async () => {
    await db.logs.bulkAdd([
      { date: '2026-10-01', day_name: 'A', duration_min: 50, status: 'complete', exercises: [] },
      { date: '2026-10-08', day_name: 'B', duration_min: 0, status: 'in_progress', exercises: [] },
    ])
    expect(await db.logs.where('status').equals('in_progress').count()).toBe(1)
  })

  it('stores settings by key', async () => {
    await setSetting('lastBackupAt', '2026-10-08')
    expect(await getSetting<string>('lastBackupAt')).toBe('2026-10-08')
  })
})

describe('upgrading from version 1', () => {
  it('keeps existing data, adds the custom exercises table and starts a block for the active plan', async () => {
    const name = 'upgrade-test'
    await Dexie.delete(name)
    const old = new Dexie(name)
    old.version(1).stores({ profile: '++id', anchors: '++id, muscle_group', plans: '++id, status, created_at', logs: '++id, date, status', settings: 'key' })
    const plan = (status: 'active' | 'archived'): Omit<WorkoutPlan, 'id'> => ({
      name: 'Old', block_type: 'Hypertrophy', summary: '', status, created_at: '2026-10-08T10:00:00Z', days: [],
    })
    await old.table('plans').bulkAdd([plan('archived'), plan('active')])
    await old.table('logs').add({ date: '2026-10-09', day_name: 'A', duration_min: 60, status: 'complete', exercises: [] })
    old.close()

    const upgraded = new Dexie(name)
    applySchema(upgraded)
    await upgraded.open()
    const plans = await upgraded.table<WorkoutPlan>('plans').toArray()
    expect(plans.find((p) => p.status === 'active')?.block_started_at).toEqual(expect.any(String))
    expect(plans.find((p) => p.status === 'archived')).not.toHaveProperty('block_started_at')
    expect(await upgraded.table('logs').count()).toBe(1)
    expect(await upgraded.table('customExercises').count()).toBe(0)
    expect(await upgraded.table('cardio').count()).toBe(0)
    upgraded.close()
    await Dexie.delete(name)
  })
})
