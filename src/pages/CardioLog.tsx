import { useLiveQuery } from 'dexie-react-hooks'
import { ClipboardPen, Play, Timer, Watch } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ActivityIcon } from '@/components/ActivityIcon'
import { CardioForm } from '@/components/CardioForm'
import { NumberField } from '@/components/NumberField'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { getCardioInProgress, logCardio, startCardio } from '@/db/cardio'
import type { CardioActivity, CardioIntervals } from '@/db/types'
import { ACTIVITIES, ACTIVITY_ORDER, INTERVAL_PRESETS, intervalsTotalSec } from '@/lib/cardio'
import { formatClock } from '@/lib/time'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'

type Mode = 'log' | 'timer' | 'intervals'

const MODES: { value: Mode; label: string; icon: typeof Timer }[] = [
  { value: 'log', label: 'Log it', icon: ClipboardPen },
  { value: 'timer', label: 'Timer', icon: Timer },
  { value: 'intervals', label: 'Intervals', icon: Play },
]

// Record cardio: type in a session you've done, or time one now, optionally as
// work/rest intervals. #/cardio?activity=cycle&for=Upper%20A starts a finisher.
export function CardioLog() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const finisherFor = params.get('for') ?? undefined
  const preset = params.get('activity') as CardioActivity | null
  const [activity, setActivity] = useState<CardioActivity>(preset && preset in ACTIVITIES ? preset : 'run')
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'log' ? 'log' : finisherFor ? 'timer' : 'log')
  const [intervals, setIntervals] = useState<CardioIntervals>(INTERVAL_PRESETS[0].intervals)
  const running = useLiveQuery(getCardioInProgress, [])

  async function start(withIntervals?: CardioIntervals) {
    await startCardio(activity, { intervals: withIntervals, finisher_for: finisherFor })
    navigate('/cardio/live', { replace: true })
  }

  return (
    <>
      <PageHeader
        title="Cardio"
        subtitle={finisherFor ? `Finisher after ${finisherFor}` : 'Log a session you have done, or time one now.'}
      />

      <Button variant="outline" className="mb-4 w-full" nativeButton={false} render={<Link to="/cardio/import" />}>
        <Watch /> Import from Apple Watch
      </Button>

      {running && (
        <Button className="mb-4 w-full" onClick={() => navigate('/cardio/live')}>
          <Timer /> Back to your {ACTIVITIES[running.activity].label.toLowerCase()} timer
        </Button>
      )}

      <section className="mb-4" aria-label="Activity">
        <div className="grid grid-cols-3 gap-2">
          {ACTIVITY_ORDER.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={activity === a}
              onClick={() => setActivity(a)}
              className={cn(
                'flex flex-col items-center gap-1 rounded-xl border border-border bg-card px-2 py-2.5 text-sm',
                activity === a && 'border-primary bg-primary/10',
              )}
            >
              <ActivityIcon activity={a} className="size-5" />
              {ACTIVITIES[a].label}
            </button>
          ))}
        </div>
      </section>

      <div role="tablist" className="mb-4 grid grid-cols-3 rounded-lg bg-muted p-1">
        {MODES.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium text-muted-foreground',
              mode === value && 'bg-background text-foreground shadow-sm',
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {mode === 'log' && (
        <CardioForm
          key={activity}
          activity={activity}
          askDate
          submitLabel="Save session"
          onSubmit={async ({ date, ...values }) => {
            await logCardio({ date: date ?? new Date().toISOString(), activity, ...values, finisher_for: finisherFor })
            showToast({ text: `${ACTIVITIES[activity].label} logged`, duration: 3000 })
            navigate('/', { replace: true })
          }}
        />
      )}

      {mode === 'timer' && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            The clock keeps running if your phone locks or you leave the app. Add distance and effort when you finish.
          </p>
          <Button size="lg" className="w-full" disabled={!!running} onClick={() => start()}>
            <Play /> Start {ACTIVITIES[activity].label.toLowerCase()}
          </Button>
        </div>
      )}

      {mode === 'intervals' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {INTERVAL_PRESETS.map((p) => {
              const selected = JSON.stringify(p.intervals) === JSON.stringify(intervals)
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setIntervals(p.intervals)}
                  className={cn('rounded-xl border border-border bg-card px-3 py-2 text-left text-sm', selected && 'border-primary bg-primary/10')}
                >
                  {p.label}
                </button>
              )
            })}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label>
              <span className="mb-1 block text-xs text-muted-foreground">Work (s)</span>
              <NumberField value={intervals.work_sec} onChange={(work_sec) => setIntervals({ ...intervals, work_sec })} aria-label="Work seconds" />
            </label>
            <label>
              <span className="mb-1 block text-xs text-muted-foreground">Rest (s)</span>
              <NumberField value={intervals.rest_sec} onChange={(rest_sec) => setIntervals({ ...intervals, rest_sec })} aria-label="Rest seconds" />
            </label>
            <label>
              <span className="mb-1 block text-xs text-muted-foreground">Rounds</span>
              <NumberField value={intervals.rounds} onChange={(rounds) => setIntervals({ ...intervals, rounds: Math.min(rounds, 50) })} aria-label="Rounds" />
            </label>
          </div>
          <p className="text-sm text-muted-foreground">
            Total {formatClock(intervalsTotalSec(intervals))}. A beep marks each change between work and rest; turn your sound on.
          </p>
          <Button
            size="lg"
            className="w-full"
            disabled={!!running || !intervals.work_sec || !intervals.rounds}
            onClick={() => start(intervals)}
          >
            <Play /> Start intervals
          </Button>
        </div>
      )}
    </>
  )
}
