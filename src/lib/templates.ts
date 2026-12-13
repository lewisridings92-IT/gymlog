import type { Equipment, Goal, PlanDay } from '@/db/types'
import { EXERCISES, findExercise } from '@/lib/exercises'
import { prescribeExercise } from '@/lib/generator/generate'

// Starting points for the plan builder. Each day lists library exercises;
// any that need equipment the user doesn't have are swapped for one with the
// same muscle and movement that they can do, or left out.

export interface Template {
  id: string
  name: string
  description: string
  days: { day_name: string; exercises: string[] }[]
}

export const TEMPLATES: Template[] = [
  {
    id: 'full-body',
    name: 'Full body',
    description: '3 days, every muscle each session',
    days: [
      { day_name: 'Full Body A', exercises: ['Back Squat', 'Barbell Bench Press', 'Barbell Row', 'Romanian Deadlift', 'Dumbbell Lateral Raise', 'Cable Curl'] },
      { day_name: 'Full Body B', exercises: ['Romanian Deadlift', 'Overhead Press', 'Lat Pulldown', 'Leg Press', 'Cable Pushdown', 'Plank'] },
      { day_name: 'Full Body C', exercises: ['Front Squat', 'Incline DB Press', 'Seated Cable Row', 'Lying Leg Curl', 'Face Pull', 'Hammer Curl'] },
    ],
  },
  {
    id: 'upper-lower',
    name: 'Upper / Lower',
    description: '4 days, upper and lower body twice a week',
    days: [
      { day_name: 'Upper A', exercises: ['Barbell Bench Press', 'Barbell Row', 'Overhead Press', 'Lat Pulldown', 'Dumbbell Lateral Raise', 'Cable Curl', 'Cable Pushdown'] },
      { day_name: 'Lower A', exercises: ['Back Squat', 'Romanian Deadlift', 'Leg Extension', 'Lying Leg Curl', 'Standing Calf Raise', 'Cable Crunch'] },
      { day_name: 'Upper B', exercises: ['Incline DB Press', 'Pull-Up', 'Seated DB Shoulder Press', 'Seated Cable Row', 'Face Pull', 'Hammer Curl', 'Overhead Cable Extension'] },
      { day_name: 'Lower B', exercises: ['Conventional Deadlift', 'Leg Press', 'Barbell Hip Thrust', 'Seated Leg Curl', 'Seated Calf Raise', 'Hanging Leg Raise'] },
    ],
  },
  {
    id: 'push-pull-legs',
    name: 'Push / Pull / Legs',
    description: '3 days (or 6 by running it twice)',
    days: [
      { day_name: 'Push', exercises: ['Barbell Bench Press', 'Overhead Press', 'Incline DB Press', 'Dumbbell Lateral Raise', 'Cable Pushdown', 'Overhead Cable Extension'] },
      { day_name: 'Pull', exercises: ['Pull-Up', 'Barbell Row', 'Seated Cable Row', 'Face Pull', 'Barbell Curl', 'Hammer Curl'] },
      { day_name: 'Legs', exercises: ['Back Squat', 'Romanian Deadlift', 'Leg Press', 'Lying Leg Curl', 'Standing Calf Raise', 'Cable Crunch'] },
    ],
  },
]

// The template exercise, or the closest one the user can do with their equipment.
function available(name: string, equipment: Equipment[]): string | null {
  const ex = findExercise(name)
  if (!ex) return null
  if (equipment.includes(ex.equipment)) return name
  const sameMuscle = EXERCISES.filter((e) => e.muscle_group === ex.muscle_group && equipment.includes(e.equipment))
  return (sameMuscle.find((e) => e.pattern === ex.pattern) ?? null)?.name ?? null
}

// Builds plan days from a template for the user's equipment and goal.
export function templateDays(template: Template, equipment: Equipment[], goal: Goal): PlanDay[] {
  return template.days.map((t) => {
    let day: PlanDay = { day_name: t.day_name, focus: '', exercises: [] }
    for (const name of t.exercises) {
      const pick = available(name, equipment)
      if (!pick || day.exercises.some((e) => e.name === pick)) continue
      const added = prescribeExercise(day, pick, goal)
      if (added) day = { ...day, exercises: [...day.exercises, added] }
    }
    return day
  })
}
