import { useLiveQuery } from 'dexie-react-hooks'
import { getCustomExercises } from '@/db/customExercises'
import { setCustomExercises } from '@/lib/exercises'

// Loads the user's own exercises into the in-memory library before the app
// renders, and keeps it up to date (e.g. after restoring a backup).
export function CustomExerciseSync({ children }: { children: React.ReactNode }) {
  const list = useLiveQuery(getCustomExercises, [])
  if (!list) return null
  setCustomExercises(list)
  return children
}
