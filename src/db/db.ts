import Dexie, { type EntityTable } from 'dexie'
import type {
  AnchorExercise, CardioSession, CustomExercise, Setting, UserProfile, WorkoutLog, WorkoutPlan,
} from './types'

// All data lives in IndexedDB on the device. Nothing is sent anywhere.
// Named before the app became GymLog. Never rename: the phone finds its data by this name.
export const db = new Dexie('apexform') as Dexie & {
  profile: EntityTable<UserProfile, 'id'>
  anchors: EntityTable<AnchorExercise, 'id'>
  plans: EntityTable<WorkoutPlan, 'id'>
  logs: EntityTable<WorkoutLog, 'id'>
  settings: EntityTable<Setting, 'key'>
  customExercises: EntityTable<CustomExercise, 'id'>
  cardio: EntityTable<CardioSession, 'id'>
}

// Only indexed fields are listed; other fields are stored as-is.
// Schema changes need a new version(n) with an upgrade, never an edit to an
// existing one. Kept in a function so tests can upgrade a copy of an old database.
export function applySchema(d: Dexie): void {
  d.version(1).stores({
    profile: '++id',
    anchors: '++id, muscle_group',
    plans: '++id, status, created_at',
    logs: '++id, date, status',
    settings: 'key',
  })

  // v2 (2026-12-13): a table for exercises the user adds to the library, and
  // training blocks. The active plan starts its first block on the day of the
  // upgrade; counting from when it was made would often show it as finished.
  d.version(2)
    .stores({ customExercises: '++id, &name' })
    .upgrade(async (tx) => {
      const now = new Date().toISOString()
      await tx.table<WorkoutPlan>('plans').where('status').equals('active').modify((plan) => {
        plan.block_started_at ??= now
      })
    })

  // v3 (2026-12-14): cardio sessions. A new, empty table.
  d.version(3).stores({ cardio: '++id, date, status' })
}

applySchema(db)

export async function getSetting<T>(key: string): Promise<T | undefined> {
  return (await db.settings.get(key))?.value as T | undefined
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value })
}
