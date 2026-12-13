import type {
  AnchorExercise, Goal, MuscleGroup, PlanDay, PlanExercise, UserProfile, WorkoutLog, WorkoutPlan,
} from '@/db/types'
import { type Exercise, exercisesFor, findExercise, isTimed, type Pattern } from '@/lib/exercises'
import { goalLabel } from '@/lib/options'
import { isStalled, suggestNext } from '@/lib/progression'
import {
  COMPOUND_WARM_UP_SETS_MIN, type DayKind, directSets, KEY_PATTERNS, MAIN_LIFTS_PER_DAY, MUSCLE_ORDER, musclePriority,
  PRESCRIPTIONS, type Prescription, SETUP_MIN, setsPerExercise, splitFor, spreadSets, TIMED_REPS, WARM_UP_MIN, WORK_SEC,
  weeklySets,
} from './rules'

export interface GenerateInput {
  profile: UserProfile
  anchors: AnchorExercise[]
  // Recent completed sessions. Used for load suggestions and to swap out stalled lifts.
  logs?: WorkoutLog[]
  now?: Date
}

// A plan exercise while it is being built; extra fields are dropped at the end.
interface Draft {
  ex: Exercise
  sets: number
  prescription: Prescription
  firstForMuscle: boolean
}

export function generatePlan({ profile, anchors, logs = [], now = new Date() }: GenerateInput): Omit<WorkoutPlan, 'id'> {
  const goal = profile.goals[0] ?? 'hypertrophy'
  const split = splitFor(profile.frequency)
  const rx = PRESCRIPTIONS[goal]
  // Strength and power blocks practise the main lift on every day that trains its muscle.
  const repeatPrimary = goal === 'maximal_strength' || goal === 'power'

  // Exercises that have stopped progressing are swapped out, unless they are the main anchor.
  const primaryAnchors = new Set(anchors.filter((a) => a.is_primary).map((a) => a.exercise_name))
  const stalled = new Set(
    unique(logs.flatMap((l) => l.exercises.map((e) => e.name))).filter((n) => isStalled(n, logs)),
  )
  const avoid = new Set([...stalled].filter((n) => !primaryAnchors.has(n)))

  // Plan one muscle at a time across the whole week, so a muscle's days get
  // different exercises and compound lifts can credit the muscles they assist.
  const usedToday = split.days.map(() => new Set<string>())
  const byMuscle = split.days.map(() => new Map<MuscleGroup, Draft[]>())
  const credit = new Map<MuscleGroup, number>()

  for (const muscle of MUSCLE_ORDER) {
    const dayIdx = split.days.flatMap((d, i) => (d.slots.some((s) => s.muscle === muscle) ? [i] : []))
    if (!dayIdx.length) continue
    const usedThisWeek = new Set<string>()
    const target = weeklySets(muscle, profile.experience_level, goal)
    const direct = directSets(target, credit.get(muscle) ?? 0, dayIdx.length)
    const perDay = spreadSets(direct, dayIdx.map((i) => split.days[i].kind))

    dayIdx.forEach((di, n) => {
      const template = split.days[di]
      const patterns = template.slots.find((s) => s.muscle === muscle)!.patterns
      const drafts: Draft[] = []
      const patternsToday = new Set<Pattern>()
      setsPerExercise(perDay[n], muscle, patterns.length).forEach((sets, slot) => {
        const ex = pickExercise({
          muscle, slot, pattern: patterns[slot], profile, anchors, avoid,
          usedToday: usedToday[di], usedThisWeek, patternsToday, kind: template.kind,
          allowPrimary: template.kind === 'heavy' || repeatPrimary,
        })
        if (!ex) return
        usedToday[di].add(ex.name)
        usedThisWeek.add(ex.name)
        patternsToday.add(ex.pattern)
        for (const m of ex.assists) credit.set(m, (credit.get(m) ?? 0) + sets)
        drafts.push({ ex, sets, prescription: rx.isolation, firstForMuscle: slot === 0 })
      })
      byMuscle[di].set(muscle, drafts)
    })
  }

  let trimmedDays = 0

  const days: PlanDay[] = split.days.map((template, di) => {
    const drafts = template.slots.flatMap((s) => byMuscle[di].get(s.muscle) ?? [])

    // Compound lifts first, keeping the day's muscle order within each group.
    const ordered = assignPrescriptions(
      [...drafts.filter((d) => d.ex.compound), ...drafts.filter((d) => !d.ex.compound)],
      rx,
      template.kind,
    )
    // Re-assign after trimming in case a main lift was dropped.
    const fitted = assignPrescriptions(fitToSession(ordered, profile.session_length), rx, template.kind)
    if (fitted.length < ordered.length || totalSets(fitted) < totalSets(ordered)) trimmedDays++

    return {
      day_name: template.day_name,
      focus: template.focus,
      kind: template.kind,
      exercises: fitted.map((d, i) => toPlanExercise(d, i === 0 && template.kind === 'heavy', rx.note, logs, stalled)),
    }
  })

  return {
    name: `${split.name} · ${goalLabel(goal)}`,
    block_type: goalLabel(goal),
    summary: summarise(profile, split.name, goal, anchors, trimmedDays),
    status: 'active',
    created_at: now.toISOString(),
    source: 'generated',
    days,
  }
}

// On heavy days the first compound lifts are the main lifts and later compounds
// are secondary. On volume days every compound lift uses the volume prescription.
function assignPrescriptions(
  drafts: Draft[],
  rx: (typeof PRESCRIPTIONS)[keyof typeof PRESCRIPTIONS],
  kind: DayKind,
): Draft[] {
  let compounds = 0
  return drafts.map((d) => {
    if (!d.ex.compound) return { ...d, prescription: rx.isolation }
    if (kind === 'volume') return { ...d, prescription: rx.volume }
    const main = compounds++ < MAIN_LIFTS_PER_DAY
    return { ...d, prescription: main ? rx.compound : rx.secondary }
  })
}

// ── Exercise choice ──────────────────────────────────────────────────────────

interface PickInput {
  muscle: MuscleGroup
  slot: number // 0 for the muscle's first exercise of the day
  pattern: Pattern | undefined // the movement the day asks for, if any
  profile: UserProfile
  anchors: AnchorExercise[]
  usedToday: Set<string>
  usedThisWeek: Set<string> // exercises already picked for this muscle on earlier days
  patternsToday: Set<Pattern> // movements this muscle has already done today
  avoid: Set<string>
  kind: DayKind
  allowPrimary: boolean // false on volume days, unless the goal repeats the main lift
}

function pickExercise({
  muscle, slot, pattern, profile, anchors, usedToday, usedThisWeek, patternsToday, avoid, kind, allowPrimary,
}: PickInput): Exercise | undefined {
  const available = exercisesFor(muscle, profile.equipment)
  const anchorEx = anchors
    .filter((a) => a.muscle_group === muscle)
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
    .map((a) => findExercise(a.exercise_name))
    .filter((e): e is Exercise => !!e && profile.equipment.includes(e.equipment))

  const anchorNames = new Set(anchorEx.map((e) => e.name))
  const all = [...anchorEx, ...available.filter((e) => !anchorNames.has(e.name))]
  const fresh = all.filter((e) => !usedToday.has(e.name))
  const candidates = fresh.filter((e) => !avoid.has(e.name)).length ? fresh.filter((e) => !avoid.has(e.name)) : fresh
  if (!candidates.length) return undefined

  // The main anchor opens the muscle's work on heavy days, whatever type it is.
  // It is also used the first time a muscle comes up if that is on a volume day.
  const primaryName = primaryOf(anchors, muscle)
  const primary = candidates.find((e) => e.name === primaryName)
  if (slot === 0 && primary && (allowPrimary || !usedThisWeek.has(primary.name))) return primary
  const others = candidates.filter((e) => e !== primary)
  const list = others.length ? others : candidates

  // How well an exercise fits the slot, 0 = best. A requested movement comes
  // first. Without one, the first slot wants a compound lift and later slots want
  // isolation work for a movement this muscle hasn't done yet today.
  const wantCompound = slot === 0
  const fit = (e: Exercise) => {
    const rightType = e.compound === wantCompound
    if (pattern) return e.pattern === pattern ? 0 : rightType ? 2 : 3
    if (slot === 0) return rightType ? 0 : 2
    return (patternsToday.has(e.pattern) ? 2 : 0) + (rightType ? 0 : 1)
  }

  // Lower rank wins; ties keep library order (anchors first).
  // 1. Anchors that fit the slot, then other anchors of the right type, then
  //    library exercises by fit.
  // 2. Within each, something not done for this muscle earlier in the week
  //    (exercise variety), so variety never costs a movement the day asked for.
  // 3. On volume days, machines, cables and dumbbells over barbells: easier to
  //    take high-rep sets close to failure safely.
  const tier = (e: Exercise) => {
    const f = fit(e)
    if (anchorNames.has(e.name)) return f === 0 ? 0 : f <= 2 ? 1 : 6
    return 2 + f
  }
  const rank = (e: Exercise) =>
    tier(e) * 4 + (usedThisWeek.has(e.name) ? 2 : 0) + (kind === 'volume' && e.equipment === 'Barbell' ? 1 : 0)
  return list.reduce((best, e) => (rank(e) < rank(best) ? e : best))
}

function primaryOf(anchors: AnchorExercise[], muscle: MuscleGroup): string | undefined {
  return anchors.find((a) => a.muscle_group === muscle && a.is_primary)?.exercise_name
}

// ── Fitting the session length ───────────────────────────────────────────────

function exerciseMinutes(d: Draft): number {
  const work = d.ex.compound ? WORK_SEC.compound : WORK_SEC.isolation
  // No rest needed after the final set.
  const seconds = d.sets * work + (d.sets - 1) * d.prescription.restSec
  return SETUP_MIN + (d.ex.compound ? COMPOUND_WARM_UP_SETS_MIN : 0) + seconds / 60
}

export function estimateMinutes(drafts: Pick<Draft, 'ex' | 'sets' | 'prescription'>[]): number {
  return WARM_UP_MIN + drafts.reduce((sum, d) => sum + exerciseMinutes(d as Draft), 0)
}

// Lower score = dropped first.
function keepScore(d: Draft): number {
  // A muscle's first exercise outranks most second exercises, so trimming thins
  // out big muscles before it drops a smaller muscle from the day.
  return musclePriority(d.ex.muscle_group) + (d.ex.compound ? 2 : 0) + (d.firstForMuscle ? 10 : 0)
    + (KEY_PATTERNS.has(d.ex.pattern) ? 2 : 0)
}

function fitToSession(drafts: Draft[], minutes: number): Draft[] {
  let list = drafts.map((d) => ({ ...d }))
  // Lowest priority first; later exercises before earlier ones on a tie.
  const byLeastImportant = () =>
    list.map((d, i) => ({ d, i })).sort((a, b) => keepScore(a.d) - keepScore(b.d) || b.i - a.i).map((x) => x.d)

  while (estimateMinutes(list) > minutes) {
    // 1. Trim big exercises back to 3 sets.
    const over3 = byLeastImportant().find((d) => d.sets > 3)
    if (over3) { over3.sets--; continue }
    // 2. Drop the least important exercise, keeping at least two.
    if (list.length > 2) {
      const drop = byLeastImportant()[0]
      list = list.filter((d) => d !== drop)
      continue
    }
    // 3. Last resort: two sets each, then a single exercise.
    const over2 = byLeastImportant().find((d) => d.sets > 2)
    if (over2) { over2.sets--; continue }
    if (list.length > 1) { list = list.filter((d) => d !== byLeastImportant()[0]); continue }
    break
  }
  return list
}

function totalSets(drafts: Draft[]): number {
  return drafts.reduce((n, d) => n + d.sets, 0)
}

// ── Output ───────────────────────────────────────────────────────────────────

function toPlanExercise(
  d: Draft,
  isFirst: boolean,
  goalNote: string | undefined,
  logs: WorkoutLog[],
  stalled: Set<string>,
): PlanExercise {
  const reps = isTimed(d.ex.name) ? TIMED_REPS : d.prescription.reps
  const notes: string[] = []
  if (isFirst && d.ex.compound) notes.push('Main lift of the day.')
  if (goalNote && d.ex.compound) notes.push(goalNote)
  const suggestion = suggestNext(d.ex, reps, logs)
  if (suggestion) notes.push(suggestion.note)
  if (stalled.has(d.ex.name)) notes.push('No progress in 3 sessions. Consider a lighter week, then build back up.')

  return {
    name: d.ex.name,
    muscle_group: d.ex.muscle_group,
    sets: d.sets,
    reps,
    rir: d.prescription.rir,
    rest: d.prescription.rest,
    ...(notes.length ? { notes: notes.join(' ') } : {}),
  }
}

function summarise(
  profile: UserProfile,
  splitName: string,
  goal: UserProfile['goals'][number],
  anchors: AnchorExercise[],
  trimmedDays: number,
): string {
  const { compound: rx, volume } = PRESCRIPTIONS[goal]
  const parts = [
    `${profile.frequency} days a week, ${splitName.toLowerCase()} split, built for ${goalLabel(goal).toLowerCase()}.`,
    `Heavy days: main lifts use ${rx.reps} reps at ${rx.rir} reps in reserve with ${rx.rest} rest.`,
    `Volume days use ${volume.reps} reps on compound lifts and different exercises, so each muscle gets two kinds of session.`,
  ]
  const primaries = anchors.filter((a) => a.is_primary).map((a) => a.exercise_name)
  if (primaries.length) parts.push(`Built around your anchors: ${primaries.join(', ')}.`)
  if (trimmedDays) parts.push(`Volume was trimmed to fit ${profile.session_length}-minute sessions.`)
  return parts.join(' ')
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)]
}

// ── Editing a saved plan ─────────────────────────────────────────────────────

export const ADDED_SETS = 3

// The prescription the generator would give a library exercise added to this
// day: main-lift reps for the first compounds of a heavy day, volume reps on
// volume days, isolation reps otherwise. Null if the name is unknown.
export function prescribeExercise(day: PlanDay, name: string, goal: Goal): PlanExercise | null {
  const ex = findExercise(name)
  if (!ex) return null
  const rx = PRESCRIPTIONS[goal]
  const compounds = day.exercises.filter((e) => findExercise(e.name)?.compound).length
  const prescription = !ex.compound ? rx.isolation
    : day.kind === 'volume' ? rx.volume
    : compounds < MAIN_LIFTS_PER_DAY ? rx.compound
    : rx.secondary
  return {
    name: ex.name,
    muscle_group: ex.muscle_group,
    sets: ADDED_SETS,
    reps: isTimed(ex.name) ? TIMED_REPS : prescription.reps,
    rir: prescription.rir,
    rest: prescription.rest,
  }
}

// Adds a library exercise to a plan day with the prescription the generator
// would give it: compound lifts go after the day's other compound lifts,
// isolation lifts go last. Returns the day unchanged if the name is unknown or
// already in the day.
export function addExerciseToDay(day: PlanDay, name: string, goal: Goal): PlanDay {
  const added = prescribeExercise(day, name, goal)
  if (!added || day.exercises.some((e) => e.name === name)) return day
  const compound = findExercise(name)!.compound
  // Compound lifts were placed first, so the first isolation lift marks the end of them.
  const firstIsolation = day.exercises.findIndex((e) => !findExercise(e.name)?.compound)
  const at = compound && firstIsolation !== -1 ? firstIsolation : day.exercises.length
  return { ...day, exercises: [...day.exercises.slice(0, at), added, ...day.exercises.slice(at)] }
}

export function removeExerciseFromDay(day: PlanDay, name: string): PlanDay {
  return { ...day, exercises: day.exercises.filter((e) => e.name !== name) }
}

// Estimated length of a saved plan day, for display.
export function estimateDayMinutes(day: PlanDay): number {
  const drafts = day.exercises.flatMap((pe) => {
    const ex = findExercise(pe.name)
    if (!ex) return []
    const prescription = { reps: pe.reps, rir: pe.rir, rest: pe.rest, restSec: parseRestSec(pe.rest) }
    return [{ ex, sets: pe.sets, prescription }]
  })
  return Math.round(estimateMinutes(drafts))
}

// "2-3 min" → 150, "60-90 s" → 75, "90 s" → 90.
export function parseRestSec(rest: string): number {
  const nums = rest.match(/\d+/g)?.map(Number) ?? []
  if (!nums.length) return 90
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length
  return /min/.test(rest) ? avg * 60 : avg
}
