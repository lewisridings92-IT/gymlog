import type {
  CardioActivity, CardioIntensity, CardioIntervals, CardioPlan, CardioSession, MuscleGroup, PlanDay, WorkoutLog,
} from '@/db/types'
import { weekStart } from '@/lib/stats'
import { formatClock } from '@/lib/time'

// ── Activities ───────────────────────────────────────────────────────────────

type PaceUnit = 'per_km' | 'per_500m' | 'per_100m' | 'kmh'

export interface ActivityInfo {
  label: string
  // How distance is entered, or null if distance doesn't apply.
  distance: 'km' | 'm' | null
  pace: PaceUnit | null
}

export const ACTIVITIES: Record<CardioActivity, ActivityInfo> = {
  run: { label: 'Running', distance: 'km', pace: 'per_km' },
  cycle: { label: 'Cycling', distance: 'km', pace: 'kmh' },
  row: { label: 'Rowing', distance: 'm', pace: 'per_500m' },
  walk: { label: 'Walking', distance: 'km', pace: 'per_km' },
  elliptical: { label: 'Elliptical', distance: 'km', pace: null },
  stairs: { label: 'Stair climber', distance: null, pace: null },
  swim: { label: 'Swimming', distance: 'm', pace: 'per_100m' },
  hiit: { label: 'HIIT', distance: null, pace: null },
  other: { label: 'Other', distance: 'km', pace: null },
}

export const ACTIVITY_ORDER: CardioActivity[] = ['run', 'cycle', 'row', 'walk', 'elliptical', 'stairs', 'swim', 'hiit', 'other']

export function activityLabel(activity: CardioActivity): string {
  return ACTIVITIES[activity].label
}

// Distance as typed (km or m, per activity) to metres, and back.
export function toMetres(activity: CardioActivity, value: number): number {
  return ACTIVITIES[activity].distance === 'km' ? Math.round(value * 1000) : Math.round(value)
}

export function fromMetres(activity: CardioActivity, metres: number): number {
  return ACTIVITIES[activity].distance === 'km' ? Math.round(metres / 10) / 100 : metres
}

// "5.2 km" or "2,000 m".
export function formatDistance(activity: CardioActivity, metres: number): string {
  if (ACTIVITIES[activity].distance === 'm') return `${metres.toLocaleString('en-GB')} m`
  return `${Number((metres / 1000).toFixed(2))} km`
}

// Seconds per unit for paces (lower is faster), or km/h for cycling.
export function paceValue(activity: CardioActivity, metres: number | undefined, sec: number): number | null {
  const unit = ACTIVITIES[activity].pace
  if (!unit || !metres || !sec) return null
  switch (unit) {
    case 'per_km': return sec / (metres / 1000)
    case 'per_500m': return sec / (metres / 500)
    case 'per_100m': return sec / (metres / 100)
    case 'kmh': return metres / 1000 / (sec / 3600)
  }
}

// "5:12 /km", "1:58 /500m", "24.3 km/h".
export function formatPace(activity: CardioActivity, value: number): string {
  const unit = ACTIVITIES[activity].pace
  if (unit === 'kmh') return `${value.toFixed(1)} km/h`
  const suffix = unit === 'per_km' ? '/km' : unit === 'per_500m' ? '/500m' : '/100m'
  return `${formatClock(value)} ${suffix}`
}

export function pace(activity: CardioActivity, metres: number | undefined, sec: number): string | null {
  const v = paceValue(activity, metres, sec)
  return v === null ? null : formatPace(activity, v)
}

// Faster is better: lower seconds per unit, or higher km/h.
export function fasterIsLower(activity: CardioActivity): boolean {
  return ACTIVITIES[activity].pace !== 'kmh'
}

// ── Effort ───────────────────────────────────────────────────────────────────
// Effort is rated 1-10 (RPE). 7 and above is vigorous and counts double
// towards the weekly target, as in the NHS/WHO guidelines.

export const EFFORT_FOR: Record<CardioIntensity, number> = { easy: 3, moderate: 5, hard: 8 }

export function intensityOf(effort: number | undefined): CardioIntensity {
  if (effort === undefined) return 'moderate'
  if (effort <= 3) return 'easy'
  return effort >= 7 ? 'hard' : 'moderate'
}

export function effortLabel(effort: number): string {
  if (effort <= 2) return 'Very easy'
  if (effort <= 3) return 'Easy'
  if (effort <= 4) return 'Steady'
  if (effort <= 6) return 'Moderate'
  if (effort <= 8) return 'Hard'
  return 'All out'
}

export const isVigorous = (s: Pick<CardioSession, 'effort'>) => (s.effort ?? 0) >= 7

// ── Weekly target ────────────────────────────────────────────────────────────

export const CARDIO_GOAL_KEY = 'cardioGoal'
export const DEFAULT_CARDIO_GOAL = 150 // moderate minutes a week (NHS/WHO)
export const CARDIO_GOAL_OPTIONS = [60, 75, 100, 150, 200, 300]

export interface WeekCardio {
  week: string // Monday, YYYY-MM-DD
  minutes: number
  vigorousMinutes: number
  // Moderate minutes plus vigorous minutes counted twice.
  credit: number
  sessions: number
}

const minutesOf = (s: CardioSession) => s.duration_sec / 60

function emptyWeek(week: string): WeekCardio {
  return { week, minutes: 0, vigorousMinutes: 0, credit: 0, sessions: 0 }
}

function addTo(w: WeekCardio, s: CardioSession) {
  const m = minutesOf(s)
  w.minutes += m
  w.sessions++
  if (isVigorous(s)) {
    w.vigorousMinutes += m
    w.credit += 2 * m
  } else w.credit += m
}

export function thisWeekCardio(sessions: CardioSession[], now = new Date()): WeekCardio {
  const week = weekStart(now)
  const w = emptyWeek(week)
  for (const s of sessions) if (s.status === 'complete' && weekStart(new Date(s.date)) === week) addTo(w, s)
  return w
}

// Cardio per week for the last `weeks` weeks, including empty weeks, oldest first.
export function weeklyCardio(sessions: CardioSession[], weeks = 12, now = new Date()): WeekCardio[] {
  const result: WeekCardio[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i * 7)
    result.push(emptyWeek(weekStart(d)))
  }
  const byWeek = new Map(result.map((w) => [w.week, w]))
  for (const s of sessions) {
    if (s.status !== 'complete') continue
    const w = byWeek.get(weekStart(new Date(s.date)))
    if (w) addTo(w, s)
  }
  return result
}

// Sessions this week that meet the plan's cardio target: the right activity
// (if one is set) and at least 80% of the target minutes.
export function planCardioDone(plan: CardioPlan, sessions: CardioSession[], now = new Date()): number {
  const week = weekStart(now)
  return sessions.filter((s) =>
    s.status === 'complete'
    && weekStart(new Date(s.date)) === week
    && (!plan.activity || s.activity === plan.activity)
    && minutesOf(s) >= plan.minutes * 0.8).length
}

export function describeTarget(t: { activity?: CardioActivity; minutes: number; intensity: CardioIntensity }): string {
  return `${t.minutes} min ${t.intensity}${t.activity ? ` ${activityLabel(t.activity).toLowerCase()}` : ' cardio'}`
}

// ── Timer ────────────────────────────────────────────────────────────────────

// Seconds on the clock: time since the start, less any time paused.
export function elapsedSec(timer: NonNullable<CardioSession['timer']>, now = Date.now()): number {
  const pausedNow = timer.paused_at ? now - new Date(timer.paused_at).getTime() : 0
  return Math.max(0, (now - new Date(timer.started_at).getTime() - timer.paused_ms - pausedNow) / 1000)
}

export function pauseTimer(timer: NonNullable<CardioSession['timer']>, now = new Date()): NonNullable<CardioSession['timer']> {
  return timer.paused_at ? timer : { ...timer, paused_at: now.toISOString() }
}

export function resumeTimer(timer: NonNullable<CardioSession['timer']>, now = new Date()): NonNullable<CardioSession['timer']> {
  if (!timer.paused_at) return timer
  return { started_at: timer.started_at, paused_ms: timer.paused_ms + (now.getTime() - new Date(timer.paused_at).getTime()) }
}

// ── Intervals ────────────────────────────────────────────────────────────────

export interface IntervalPhase {
  phase: 'work' | 'rest' | 'done'
  round: number // 1-based
  remaining: number // seconds left in this phase
}

export function intervalsTotalSec(iv: CardioIntervals): number {
  // No rest after the last round.
  return iv.rounds * iv.work_sec + (iv.rounds - 1) * iv.rest_sec
}

export function intervalPhase(iv: CardioIntervals, elapsed: number): IntervalPhase {
  if (elapsed >= intervalsTotalSec(iv)) return { phase: 'done', round: iv.rounds, remaining: 0 }
  const cycle = iv.work_sec + iv.rest_sec
  const round = Math.floor(elapsed / cycle) + 1
  const into = elapsed - (round - 1) * cycle
  return into < iv.work_sec
    ? { phase: 'work', round, remaining: iv.work_sec - into }
    : { phase: 'rest', round, remaining: cycle - into }
}

export const INTERVAL_PRESETS: { label: string; intervals: CardioIntervals }[] = [
  { label: '8 × 30 s / 90 s', intervals: { work_sec: 30, rest_sec: 90, rounds: 8 } },
  { label: '10 × 1 min / 1 min', intervals: { work_sec: 60, rest_sec: 60, rounds: 10 } },
  { label: 'Tabata 8 × 20 s / 10 s', intervals: { work_sec: 20, rest_sec: 10, rounds: 8 } },
  { label: '5 × 3 min / 2 min', intervals: { work_sec: 180, rest_sec: 120, rounds: 5 } },
]

// ── Progress ─────────────────────────────────────────────────────────────────

export interface PacePoint {
  date: string
  pace: number // seconds per unit, or km/h for cycling
  distance_m: number
  duration_sec: number
}

// Pace for each finished session of an activity that has a distance, oldest first.
export function paceTrend(sessions: CardioSession[], activity: CardioActivity): PacePoint[] {
  return sessions
    .filter((s) => s.status === 'complete' && s.activity === activity)
    .flatMap((s) => {
      const p = paceValue(activity, s.distance_m, s.duration_sec)
      return p === null ? [] : [{ date: s.date, pace: p, distance_m: s.distance_m!, duration_sec: s.duration_sec }]
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}

// Activities with at least one session that has a pace, most used first.
export function activitiesWithPace(sessions: CardioSession[]): CardioActivity[] {
  const counts = new Map<CardioActivity, number>()
  for (const s of sessions) if (paceValue(s.activity, s.distance_m, s.duration_sec) !== null) counts.set(s.activity, (counts.get(s.activity) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a)
}

// ── Hard cardio and leg day ──────────────────────────────────────────────────
// Hard cardio close to a leg session can blunt strength gains, mostly in the
// legs (Wilson et al. 2012). The app shows a tip rather than blocking anything.

const LEGS: MuscleGroup[] = ['Quads', 'Hamstrings', 'Glutes']
const LEG_WINDOW_MS = 24 * 3600_000

export function isLegDay(exercises: { muscle_group: MuscleGroup }[]): boolean {
  if (!exercises.length) return false
  return exercises.filter((e) => LEGS.includes(e.muscle_group)).length / exercises.length >= 0.4
}

// Whether a hard session now sits close to leg training: a leg session in the
// last 24 hours, or a leg day coming up next.
export function legDayClash(
  effort: number | undefined,
  recentLogs: Pick<WorkoutLog, 'date' | 'status' | 'exercises'>[],
  nextDay: Pick<PlanDay, 'exercises'> | undefined,
  now = new Date(),
): boolean {
  if ((effort ?? 0) < 7) return false
  const recentLegs = recentLogs.some((l) =>
    l.status === 'complete' && now.getTime() - new Date(l.date).getTime() < LEG_WINDOW_MS && isLegDay(l.exercises))
  return recentLegs || (!!nextDay && isLegDay(nextDay.exercises))
}
