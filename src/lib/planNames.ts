import type { PlanDay, WorkoutPlan } from '@/db/types'

// Renaming plans and plan days. Generated plans remember the generator's name
// (`generated_name`) so a rename survives regenerating the plan.

export const MAX_DAY_NAME = 30
export const MAX_PLAN_NAME = 60

// Returns a message for the first problem, or null if the name can be used.
// Day names must be unique within a plan: sessions are logged under them.
export function validateDayName(name: string, otherNames: string[]): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Give the day a name'
  if (trimmed.length > MAX_DAY_NAME) return `Keep it to ${MAX_DAY_NAME} characters`
  if (otherNames.some((n) => n.trim().toLowerCase() === trimmed.toLowerCase()))
    return `Another day is already called "${trimmed}"`
  return null
}

export function validatePlanName(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Give the plan a name'
  if (trimmed.length > MAX_PLAN_NAME) return `Keep it to ${MAX_PLAN_NAME} characters`
  return null
}

// Renames a day. On a generated plan the generator's name is kept so the new
// name can be carried over when the plan is regenerated.
export function renameDay(day: PlanDay, name: string, generated: boolean): PlanDay {
  const trimmed = name.trim()
  if (!generated) return { ...day, day_name: trimmed }
  const original = day.generated_name ?? day.day_name
  const { generated_name: _old, ...rest } = day
  // Renaming back to the generator's name forgets the rename.
  return trimmed === original ? { ...rest, day_name: trimmed } : { ...rest, day_name: trimmed, generated_name: original }
}

export function renamePlan(
  plan: Pick<WorkoutPlan, 'name' | 'generated_name'>, name: string, generated: boolean,
): Pick<WorkoutPlan, 'name' | 'generated_name'> {
  const trimmed = name.trim()
  if (!generated) return { name: trimmed, generated_name: undefined }
  const original = plan.generated_name ?? plan.name
  return { name: trimmed, generated_name: trimmed === original ? undefined : original }
}

// Puts the user's names back onto a freshly generated plan: a new day gets the
// name the user gave the old day the generator called the same thing. A name
// that would clash with another day in the new plan is skipped.
export function carryOverNames(
  previous: Pick<WorkoutPlan, 'name' | 'generated_name' | 'days'> | null | undefined,
  next: Omit<WorkoutPlan, 'id'>,
): Omit<WorkoutPlan, 'id'> {
  if (!previous) return next
  const renamed = new Map(
    previous.days.filter((d) => d.generated_name).map((d) => [d.generated_name!, d.day_name]),
  )
  const taken = new Set(next.days.map((d) => d.day_name.toLowerCase()))
  const days = next.days.map((d) => {
    const name = renamed.get(d.day_name)
    if (!name || taken.has(name.toLowerCase())) return d
    taken.add(name.toLowerCase())
    return { ...d, day_name: name, generated_name: d.day_name }
  })
  const keepPlanName = previous.generated_name !== undefined && previous.generated_name === next.name
  return keepPlanName ? { ...next, name: previous.name, generated_name: next.name, days } : { ...next, days }
}
