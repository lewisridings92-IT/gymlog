import { setCustomExercises, validateExerciseName } from '@/lib/exercises'
import { db } from './db'
import type { CustomExercise } from './types'

export async function getCustomExercises(): Promise<CustomExercise[]> {
  return db.customExercises.orderBy('name').toArray()
}

// Adds an exercise to the user's library. Throws with a message if the name is
// empty or already used.
export async function addCustomExercise(exercise: Omit<CustomExercise, 'id'>): Promise<CustomExercise> {
  const error = validateExerciseName(exercise.name)
  if (error) throw new Error(error)
  const saved = { ...exercise, name: exercise.name.trim() }
  const id = await db.customExercises.add(saved)
  // Make it findable straight away, before the live query catches up.
  setCustomExercises(await getCustomExercises())
  return { ...saved, id }
}

// Removes it from the library. Plans and past sessions that use it keep it.
export async function deleteCustomExercise(id: number): Promise<void> {
  await db.customExercises.delete(id)
  setCustomExercises(await getCustomExercises())
}
