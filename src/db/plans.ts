import { addExerciseToDay, generatePlan, prescribeExercise, removeExerciseFromDay } from '@/lib/generator/generate'
import { buildCustomPlan, type CustomPlanDraft, validateDraft } from '@/lib/customPlan'
import { carryOverNames, renameDay, renamePlan, validateDayName, validatePlanName } from '@/lib/planNames'
import { getAnchors } from './anchors'
import { db } from './db'
import { getProfile } from './profile'
import type { CardioPlan, CardioTarget, PlanDay, PlanExercise, WorkoutLog, WorkoutPlan } from './types'

// The number of recent sessions used when regenerating (as in the Base44 app).
export const RECENT_LOGS = 6

export async function getActivePlan(): Promise<WorkoutPlan | null> {
  return (await db.plans.where('status').equals('active').last()) ?? null
}

// Saves a new active plan; older plans are kept as archived.
export async function saveNewPlan(plan: Omit<WorkoutPlan, 'id'>): Promise<number> {
  return db.transaction('rw', db.plans, async () => {
    await db.plans.where('status').equals('active').modify({ status: 'archived' })
    return (await db.plans.add({ ...plan, status: 'active' }))!
  })
}

export function isCustomPlan(plan: Pick<WorkoutPlan, 'source'> | null | undefined): boolean {
  return plan?.source === 'custom'
}

// Saves a plan the user built. Editing the active custom plan updates it in
// place; anything else (a new plan, or a customised generated plan) becomes the
// new active plan and the old one is archived.
export async function saveCustomPlan(draft: CustomPlanDraft, editingId?: number): Promise<number> {
  const error = validateDraft(draft)
  if (error) throw new Error(error)
  const plan = buildCustomPlan(draft)
  return db.transaction('rw', db.plans, async () => {
    const current = editingId === undefined ? undefined : await db.plans.get(editingId)
    if (current?.status === 'active' && isCustomPlan(current)) {
      const { created_at: _created, ...changes } = plan
      await db.plans.update(editingId!, changes)
      return editingId!
    }
    const previous = await getActivePlan()
    return saveNewPlan(previous?.cardio ? { ...plan, cardio: previous.cardio } : plan)
  })
}

// Profile edits rebuild a generated plan so it matches the new profile, but
// leave a plan the user built alone.
export async function refreshGeneratedPlan(): Promise<void> {
  if (!isCustomPlan(await getActivePlan())) await generateAndSavePlan()
}

export async function recentLogs(limit = RECENT_LOGS): Promise<WorkoutLog[]> {
  return db.logs.orderBy('date').reverse().filter((l) => l.status === 'complete').limit(limit).toArray()
}

// Builds a plan from the saved profile, anchors and recent sessions. Names the
// user gave the previous generated plan and its days are kept.
export async function generateAndSavePlan(): Promise<WorkoutPlan> {
  const profile = await getProfile()
  if (!profile?.onboarding_complete) throw new Error('Finish onboarding first')
  const previous = await getActivePlan()
  const generated = generatePlan({ profile, anchors: await getAnchors(), logs: await recentLogs() })
  const plan = keepCardio(previous, isCustomPlan(previous) ? generated : carryOverNames(previous, generated))
  const id = await saveNewPlan(plan)
  return { ...plan, id }
}

// ── Editing the active plan ──────────────────────────────────────────────────
// Edits change the saved plan in place. Sessions already started keep their own
// copy of the day, and regenerating replaces the plan (edits included).

async function updateDay(planId: number, dayIndex: number, change: (day: PlanDay) => PlanDay): Promise<void> {
  await db.transaction('rw', db.plans, async () => {
    const plan = await db.plans.get(planId)
    if (!plan?.days[dayIndex]) throw new Error('Plan day not found')
    const days = plan.days.map((d, i) => (i === dayIndex ? change(d) : d))
    await db.plans.update(planId, { days })
  })
}

// Generated plans keep compound lifts first; the user's own plans keep their
// order, so the exercise goes at the end.
export async function addPlanExercise(planId: number, dayIndex: number, name: string): Promise<void> {
  const goal = (await getProfile())?.goals[0] ?? 'hypertrophy'
  const custom = isCustomPlan(await db.plans.get(planId))
  await updateDay(planId, dayIndex, (day) => {
    if (!custom) return addExerciseToDay(day, name, goal)
    const added = prescribeExercise(day, name, goal)
    return added && !day.exercises.some((e) => e.name === name) ? { ...day, exercises: [...day.exercises, added] } : day
  })
}

// Returns what was removed and where, so it can be put back (Undo).
export async function removePlanExercise(
  planId: number, dayIndex: number, name: string,
): Promise<{ exercise: PlanExercise; at: number } | null> {
  let removed: { exercise: PlanExercise; at: number } | null = null
  await updateDay(planId, dayIndex, (day) => {
    const at = day.exercises.findIndex((e) => e.name === name)
    if (at >= 0) removed = { exercise: day.exercises[at], at }
    return removeExerciseFromDay(day, name)
  })
  return removed
}

export async function restorePlanExercise(planId: number, dayIndex: number, exercise: PlanExercise, at: number): Promise<void> {
  await updateDay(planId, dayIndex, (day) => {
    if (day.exercises.some((e) => e.name === exercise.name)) return day
    const exercises = [...day.exercises]
    exercises.splice(Math.min(at, exercises.length), 0, exercise)
    return { ...day, exercises }
  })
}

// Starts a new training block today without changing the plan.
export async function restartBlock(planId: number, now = new Date()): Promise<void> {
  await db.plans.update(planId, { block_started_at: now.toISOString() })
}

// Finished sessions logged under a day name, e.g. before the day was renamed.
export async function countSessionsNamed(name: string): Promise<number> {
  return db.logs.filter((l) => l.status === 'complete' && l.day_name === name).count()
}

// Renames past sessions so History and Next up follow a renamed day.
export async function renameSessions(from: string, to: string): Promise<number> {
  return db.logs.filter((l) => l.day_name === from).modify({ day_name: to })
}

// Renames a day of the active plan. Throws with a message if the name can't be used.
export async function renamePlanDay(planId: number, dayIndex: number, name: string): Promise<void> {
  await db.transaction('rw', db.plans, async () => {
    const plan = await db.plans.get(planId)
    if (!plan?.days[dayIndex]) throw new Error('Plan day not found')
    const error = validateDayName(name, plan.days.filter((_, i) => i !== dayIndex).map((d) => d.day_name))
    if (error) throw new Error(error)
    const days = plan.days.map((d, i) => (i === dayIndex ? renameDay(d, name, !isCustomPlan(plan)) : d))
    await db.plans.update(planId, { days })
  })
}

export async function renameActivePlan(planId: number, name: string): Promise<void> {
  const error = validatePlanName(name)
  if (error) throw new Error(error)
  await db.transaction('rw', db.plans, async () => {
    const plan = await db.plans.get(planId)
    if (!plan) throw new Error('Plan not found')
    await db.plans.update(planId, renamePlan(plan, name, !isCustomPlan(plan)))
  })
}

// ── Cardio in the plan ───────────────────────────────────────────────────────

// A rebuilt plan keeps the weekly cardio target and any finishers on days that
// have the same name in the new plan.
function keepCardio(previous: WorkoutPlan | null, next: Omit<WorkoutPlan, 'id'>): Omit<WorkoutPlan, 'id'> {
  if (!previous) return next
  const finishers = new Map(previous.days.filter((d) => d.finisher).map((d) => [d.day_name, d.finisher!]))
  return {
    ...next,
    ...(previous.cardio && { cardio: previous.cardio }),
    days: next.days.map((d) => (finishers.has(d.day_name) ? { ...d, finisher: finishers.get(d.day_name) } : d)),
  }
}

// Sets (or with undefined, removes) the plan's weekly cardio target.
export async function setPlanCardio(planId: number, cardio: CardioPlan | undefined): Promise<void> {
  await db.plans.update(planId, { cardio })
}

export async function setDayFinisher(planId: number, dayIndex: number, finisher: CardioTarget | undefined): Promise<void> {
  await updateDay(planId, dayIndex, (day) => {
    const { finisher: _old, ...rest } = day
    return finisher ? { ...rest, finisher } : rest
  })
}
