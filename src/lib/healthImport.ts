import type { CardioActivity, CardioSession } from '@/db/types'

// Bringing Apple Watch workouts in from Apple Health, without any network:
// either JSON copied by an iOS Shortcut, or the Health app's full export
// (a zip containing export.xml). Everything here is pure; reading the zip
// lives in src/db/healthImport.ts.

export interface ImportedWorkout {
  start: string // ISO date-time
  activity: CardioActivity
  duration_sec: number
  distance_m?: number
  calories?: number
  avg_hr?: number
  appleType: string // as Apple named it, e.g. "Outdoor Run" or "HKWorkoutActivityTypeRowing"
  strength: boolean // strength workouts are logged in ApexForm itself, so skipped by default
}

// ── Workout types ────────────────────────────────────────────────────────────

// Apple's name for a workout ("HKWorkoutActivityTypeRunning", "Outdoor Run",
// "Indoor Cycle"...) to an ApexForm activity, or 'strength'.
export function mapAppleType(name: string): CardioActivity | 'strength' {
  const n = name.replace(/^HKWorkoutActivityType/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  if (/strength|weight|core training/.test(n)) return 'strength'
  if (/high intensity|hiit|interval/.test(n)) return 'hiit'
  if (/run|jog/.test(n)) return 'run'
  if (/cycl|bik|spin/.test(n)) return 'cycle'
  if (/row/.test(n)) return 'row'
  if (/walk|hik/.test(n)) return 'walk'
  if (/ellip|cross ?trainer/.test(n)) return 'elliptical'
  if (/stair|step/.test(n)) return 'stairs'
  if (/swim/.test(n)) return 'swim'
  return 'other'
}

// ── Loose parsing of values with units ───────────────────────────────────────
// Shortcuts gives values as text that can include units ("32.5 min",
// "5.1 km", "350 kcal", "1:02:15"), so parsing is forgiving.

function num(text: string): number | null {
  const m = text.replace(/,(?=\d{3}\b)/g, '').match(/-?\d+(\.\d+)?/)
  return m ? Number(m[0]) : null
}

// Duration in seconds from "1:02:15", "32:10", "32.5 min", "1.5 hr", "1950 s"
// or a bare number of minutes.
export function parseDuration(value: unknown, defaultUnit: 'min' | 's' = 'min'): number | null {
  if (typeof value === 'number') return value > 0 ? Math.round(defaultUnit === 'min' ? value * 60 : value) : null
  if (typeof value !== 'string' || !value.trim()) return null
  const t = value.trim().toLowerCase()
  const clock = t.match(/^(\d+):(\d{2})(?::(\d{2}))?$/)
  if (clock) {
    const [a, b, c] = [Number(clock[1]), Number(clock[2]), clock[3] ? Number(clock[3]) : null]
    return c === null ? a * 60 + b : a * 3600 + b * 60 + c
  }
  const n = num(t)
  if (n === null || n <= 0) return null
  if (/\bh(ou)?rs?\b|\bhr\b/.test(t)) return Math.round(n * 3600)
  if (/\bmin/.test(t)) return Math.round(n * 60)
  if (/\bs(ec)?\b|seconds?/.test(t)) return Math.round(n)
  return Math.round(defaultUnit === 'min' ? n * 60 : n)
}

// Distance in metres from "5.1 km", "3.2 mi", "2,000 m", "1500 yd" or a bare
// number in the given unit.
export function parseDistance(value: unknown, defaultUnit: 'km' | 'm' | 'mi' = 'km'): number | null {
  const text = typeof value === 'number' ? `${value} ${defaultUnit}` : typeof value === 'string' ? value.toLowerCase() : ''
  const n = num(text)
  if (n === null || n <= 0) return null
  if (/\bkm\b|kilomet/.test(text)) return Math.round(n * 1000)
  if (/\bmi\b|mile/.test(text)) return Math.round(n * 1609.344)
  if (/\byd|yard/.test(text)) return Math.round(n * 0.9144)
  if (/\bm\b|met(er|re)s?\b/.test(text)) return Math.round(n)
  return Math.round(n * (defaultUnit === 'km' ? 1000 : defaultUnit === 'mi' ? 1609.344 : 1))
}

// Energy in kcal from "350 kcal", "350 Cal" or "1465 kJ".
export function parseCalories(value: unknown): number | null {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.toLowerCase() : ''
  const n = num(text)
  if (n === null || n <= 0) return null
  return Math.round(/\bkj\b/.test(text) ? n / 4.184 : n)
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

// Dates as ISO 8601, as Apple's export writes them ("2026-12-14 07:30:12 +0000"),
// or as Shortcuts shows them by default ("14 Dec 2026 at 07:30").
export function parseDate(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const t = value.trim()
  const apple = t.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2})(\d{2})$/)
  if (apple) return new Date(`${apple[1]}T${apple[2]}${apple[3]}:${apple[4]}`).toISOString()
  const shortcut = t.match(/^(\d{1,2}) ([A-Za-z]+),? (\d{4})(?:,? (?:at )?(\d{1,2}):(\d{2})(?::(\d{2}))?)?/)
  if (shortcut) {
    const month = MONTHS.indexOf(shortcut[2].slice(0, 3).toLowerCase())
    if (month >= 0) {
      const d = new Date(Number(shortcut[3]), month, Number(shortcut[1]), Number(shortcut[4] ?? 0), Number(shortcut[5] ?? 0), Number(shortcut[6] ?? 0))
      return d.toISOString()
    }
  }
  const ms = Date.parse(t)
  return Number.isNaN(ms) ? null : new Date(ms).toISOString()
}

// ── From the Shortcut ────────────────────────────────────────────────────────

const pick = (o: Record<string, unknown>, ...keys: string[]) => {
  for (const k of keys) if (o[k] !== undefined && o[k] !== '') return o[k]
  return undefined
}

function toWorkout(o: Record<string, unknown>): ImportedWorkout | null {
  const appleType = String(pick(o, 'type', 'workout', 'activity', 'name') ?? '')
  const start = parseDate(pick(o, 'start', 'startDate', 'start_date', 'date'))
  const seconds = o.duration_sec !== undefined ? parseDuration(o.duration_sec, 's') : parseDuration(pick(o, 'duration_min', 'duration', 'minutes'), 'min')
  if (!appleType || !start || !seconds) return null
  const mapped = mapAppleType(appleType)
  const distance = o.distance_m !== undefined ? parseDistance(o.distance_m, 'm') : parseDistance(pick(o, 'distance_km', 'distance'), 'km')
  const calories = parseCalories(pick(o, 'calories', 'energy', 'active_energy', 'kcal'))
  const hr = num(String(pick(o, 'avg_hr', 'heart_rate', 'heartRate') ?? ''))
  return {
    start,
    activity: mapped === 'strength' ? 'other' : mapped,
    duration_sec: seconds,
    ...(distance && { distance_m: distance }),
    ...(calories && { calories }),
    ...(hr && hr > 0 && { avg_hr: Math.round(hr) }),
    appleType,
    strength: mapped === 'strength',
  }
}

export interface ParseResult {
  workouts: ImportedWorkout[]
  skipped: number // entries that couldn't be read (no type, date or duration)
}

// Reads what the Shortcut copied: a JSON list of workouts (or { workouts: [...] }).
// A trailing comma, as a Shortcut's "Combine Text" can leave, is allowed.
export function parseShortcutJson(text: string): ParseResult | { error: string } {
  const trimmed = text.trim()
  // The Shortcut copies one object per line, each ending in a comma, with no
  // surrounding brackets. Wrap those first, then drop any trailing commas.
  const wrapped = trimmed.startsWith('{') && !/^\{\s*"workouts"/.test(trimmed) ? `[${trimmed}]` : trimmed
  const cleaned = wrapped.replace(/,\s*([\]}])/g, '$1')
  let raw: unknown
  try {
    raw = JSON.parse(cleaned)
  } catch {
    return { error: "That isn't workout data from the Shortcut. Run the Shortcut again, then tap Paste." }
  }
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' && Array.isArray((raw as { workouts?: unknown }).workouts) ? (raw as { workouts: unknown[] }).workouts : null
  if (!list) return { error: 'No workouts found in what was copied.' }
  const workouts = list.flatMap((o) => (o && typeof o === 'object' ? [toWorkout(o as Record<string, unknown>)] : [null])).filter((w): w is ImportedWorkout => !!w)
  return { workouts, skipped: list.length - workouts.length }
}

// ── From the Health app's export.xml ─────────────────────────────────────────
// export.xml can be hundreds of MB, almost all of it heart-rate and step
// records. WorkoutScanner takes the text in chunks and keeps only <Workout>
// elements, so the whole file never has to be held in memory.

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of tag.matchAll(/(\w+)="([^"]*)"/g)) out[m[1]] = m[2]
  return out
}

// One <Workout ...> element (with its children, if any) to a workout.
export function parseWorkoutElement(xml: string): ImportedWorkout | null {
  const open = xml.match(/^<Workout\b[^>]*>/)
  if (!open) return null
  const a = attrs(open[0])
  const appleType = a.workoutActivityType ?? ''
  const start = parseDate(a.startDate)
  const seconds = parseDuration(`${a.duration} ${a.durationUnit ?? 'min'}`)
  if (!appleType || !start || !seconds) return null

  // Newer exports put totals in <WorkoutStatistics> children; older ones use attributes.
  let distance = a.totalDistance ? parseDistance(`${a.totalDistance} ${a.totalDistanceUnit ?? 'km'}`) : null
  let calories = a.totalEnergyBurned ? parseCalories(`${a.totalEnergyBurned} ${a.totalEnergyBurnedUnit ?? 'kcal'}`) : null
  let hr: number | null = null
  for (const m of xml.matchAll(/<WorkoutStatistics\b[^>]*>/g)) {
    const s = attrs(m[0])
    if (/Distance/.test(s.type ?? '') && s.sum) distance ??= parseDistance(`${s.sum} ${s.unit ?? 'km'}`)
    if (/ActiveEnergyBurned/.test(s.type ?? '') && s.sum) calories ??= parseCalories(`${s.sum} ${s.unit ?? 'kcal'}`)
    if (/HeartRate/.test(s.type ?? '') && s.average) hr = Math.round(Number(s.average))
  }
  const mapped = mapAppleType(appleType)
  return {
    start,
    activity: mapped === 'strength' ? 'other' : mapped,
    duration_sec: seconds,
    ...(distance && { distance_m: distance }),
    ...(calories && { calories }),
    ...(hr && hr > 0 && { avg_hr: hr }),
    appleType,
    strength: mapped === 'strength',
  }
}

export class WorkoutScanner {
  private buffer = ''
  readonly workouts: ImportedWorkout[] = []

  push(chunk: string): void {
    this.buffer += chunk
    for (;;) {
      const start = this.buffer.indexOf('<Workout ')
      if (start < 0) {
        // Keep a short tail in case "<Workout " is split across chunks.
        this.buffer = this.buffer.slice(-16)
        return
      }
      const openEnd = this.buffer.indexOf('>', start)
      if (openEnd < 0) return this.trim(start)
      let end: number
      if (this.buffer[openEnd - 1] === '/') end = openEnd + 1 // <Workout ... />
      else {
        const close = this.buffer.indexOf('</Workout>', openEnd)
        if (close < 0) return this.trim(start)
        end = close + '</Workout>'.length
      }
      const w = parseWorkoutElement(this.buffer.slice(start, end))
      if (w) this.workouts.push(w)
      this.buffer = this.buffer.slice(end)
    }
  }

  private trim(start: number) {
    this.buffer = this.buffer.slice(start)
  }
}

// ── Duplicates ───────────────────────────────────────────────────────────────

const SAME_START_MS = 3 * 60_000

// Whether ApexForm already has this workout: a cardio session starting within
// a few minutes of it.
export function isDuplicate(w: Pick<ImportedWorkout, 'start'>, existing: Pick<CardioSession, 'date'>[]): boolean {
  const t = new Date(w.start).getTime()
  return existing.some((s) => Math.abs(new Date(s.date).getTime() - t) < SAME_START_MS)
}

// Newest first, with repeats within the import itself removed.
export function prepareImport(workouts: ImportedWorkout[]): ImportedWorkout[] {
  const sorted = [...workouts].sort((a, b) => b.start.localeCompare(a.start))
  const out: ImportedWorkout[] = []
  for (const w of sorted) if (!isDuplicate(w, out.map((o) => ({ date: o.start })))) out.push(w)
  return out
}
