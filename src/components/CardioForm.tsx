import { useLiveQuery } from 'dexie-react-hooks'
import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { NumberField } from '@/components/NumberField'
import { Button } from '@/components/ui/button'
import type { CardioDetails } from '@/db/cardio'
import { db } from '@/db/db'
import { getActivePlan } from '@/db/plans'
import type { CardioActivity } from '@/db/types'
import { ACTIVITIES, effortLabel, legDayClash, pace, toMetres } from '@/lib/cardio'
import { nextDayIndex } from '@/lib/schedule'
import { cn } from '@/lib/utils'

export interface CardioFormValues extends CardioDetails {
  date?: string // only when the form asks for it
  duration_sec: number
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-base placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none'

// "2026-12-14T07:30" for a datetime-local input, in local time.
function localInput(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`
}

// Details of a cardio session: how long, how far, how hard, plus optional heart
// rate, calories and notes. Used to log a past session and to finish a timed one.
export function CardioForm({
  activity, initialDurationSec = 0, askDate = false, submitLabel, onSubmit, onCancel,
}: {
  activity: CardioActivity
  initialDurationSec?: number
  askDate?: boolean
  submitLabel: string
  onSubmit: (values: CardioFormValues) => Promise<void>
  onCancel?: () => void
}) {
  const info = ACTIVITIES[activity]
  // Opened now, so the latest allowed time is now (no future sessions).
  const [latest] = useState(() => localInput(new Date()))
  const [date, setDate] = useState(latest)
  const [minutes, setMinutes] = useState(Math.floor(initialDurationSec / 60))
  const [seconds, setSeconds] = useState(Math.round(initialDurationSec % 60))
  const [distance, setDistance] = useState(0) // km or m, as the activity uses
  const [effort, setEffort] = useState<number>()
  const [hr, setHr] = useState(0)
  const [calories, setCalories] = useState(0)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // For the leg-day tip: recent strength sessions and what's up next.
  const context = useLiveQuery(async () => {
    const since = new Date(Date.now() - 2 * 86_400_000).toISOString()
    const [recent, plan, all] = await Promise.all([
      db.logs.where('date').above(since).toArray(),
      getActivePlan(),
      db.logs.where('status').equals('complete').toArray(),
    ])
    const next = plan ? plan.days[nextDayIndex(plan.days, all)] : undefined
    return { recent, next }
  }, [])

  const durationSec = minutes * 60 + seconds
  const metres = info.distance && distance ? toMetres(activity, distance) : undefined
  const livePace = metres ? pace(activity, metres, durationSec) : null
  const clash = context && legDayClash(effort, context.recent, context.next)

  async function submit() {
    if (durationSec <= 0) return setError('Enter how long the session lasted')
    setSaving(true)
    setError(null)
    try {
      await onSubmit({
        ...(askDate && { date: new Date(date).toISOString() }),
        duration_sec: durationSec,
        distance_m: metres,
        effort,
        avg_hr: hr || undefined,
        calories: calories || undefined,
        note,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save')
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      {askDate && (
        <label className="block">
          <span className="mb-1 block text-sm font-medium">When</span>
          <input type="datetime-local" value={date} max={latest} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </label>
      )}

      <div className="grid grid-cols-2 gap-3">
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Duration</legend>
          <div className="flex items-center gap-1.5">
            <NumberField value={minutes} onChange={setMinutes} placeholder="0" aria-label="Minutes" />
            <span className="text-sm text-muted-foreground">min</span>
            <NumberField value={seconds} onChange={(s) => setSeconds(Math.min(59, s))} placeholder="0" aria-label="Seconds" />
            <span className="text-sm text-muted-foreground">s</span>
          </div>
        </fieldset>
        {info.distance && (
          <label>
            <span className="mb-1 block text-sm font-medium">Distance (optional)</span>
            <span className="flex items-center gap-1.5">
              <NumberField decimal={info.distance === 'km'} value={distance} onChange={setDistance} placeholder="0" aria-label={`Distance in ${info.distance}`} />
              <span className="text-sm text-muted-foreground">{info.distance}</span>
            </span>
          </label>
        )}
      </div>
      {livePace && <p className="-mt-2 text-sm text-muted-foreground">Pace: <span className="text-foreground tabular-nums">{livePace}</span></p>}

      <fieldset>
        <legend className="mb-1 text-sm font-medium">
          How hard was it? <span className="font-normal text-muted-foreground">{effort ? `${effort}/10 · ${effortLabel(effort)}` : '(optional)'}</span>
        </legend>
        <div className="grid grid-cols-10 gap-1" role="radiogroup" aria-label="Effort from 1 to 10">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={effort === n}
              aria-label={`${n}: ${effortLabel(n)}`}
              onClick={() => setEffort(effort === n ? undefined : n)}
              className={cn(
                'h-10 rounded-md border border-border text-sm tabular-nums',
                n >= 7 && 'border-destructive/40',
                effort === n && 'border-primary bg-primary text-primary-foreground',
              )}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">1–3 easy, 4–6 moderate, 7–10 hard. Hard minutes count double towards your weekly target.</p>
      </fieldset>

      {clash && (
        <p className="flex gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground" role="note">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          Hard cardio close to leg day can hold back your lifts. Keep it easy, or put it on a different day if you can.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="mb-1 block text-sm font-medium">Avg heart rate</span>
          <span className="flex items-center gap-1.5">
            <NumberField value={hr} onChange={setHr} placeholder="–" aria-label="Average heart rate" />
            <span className="text-sm text-muted-foreground">bpm</span>
          </span>
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium">Calories</span>
          <span className="flex items-center gap-1.5">
            <NumberField value={calories} onChange={setCalories} placeholder="–" aria-label="Calories" />
            <span className="text-sm text-muted-foreground">kcal</span>
          </span>
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-medium">Notes</span>
        <textarea
          value={note}
          rows={2}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Route, incline, how it felt…"
          className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-base placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
        />
      </label>

      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <div className="space-y-2">
        <Button size="lg" className="w-full" disabled={saving} onClick={submit}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="ghost" className="w-full" disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  )
}
