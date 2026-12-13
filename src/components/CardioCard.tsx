import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Plus, Timer, Watch } from 'lucide-react'
import { Link } from 'react-router'
import { ActivityIcon } from '@/components/ActivityIcon'
import { Button } from '@/components/ui/button'
import { completedCardio, getCardioInProgress } from '@/db/cardio'
import { getSetting } from '@/db/db'
import type { CardioPlan, CardioSession } from '@/db/types'
import { useNow } from '@/hooks/useNow'
import { ACTIVITIES, CARDIO_GOAL_KEY, DEFAULT_CARDIO_GOAL, describeTarget, elapsedSec, planCardioDone, thisWeekCardio } from '@/lib/cardio'
import { formatClock } from '@/lib/time'

// Home: this week's cardio against the weekly target, the plan's cardio
// target if it has one, and a way to log or resume a session.
export function CardioCard({ planCardio }: { planCardio?: CardioPlan }) {
  const sessions = useLiveQuery(completedCardio, [])
  const running = useLiveQuery(getCardioInProgress, [])
  const goal = useLiveQuery(() => getSetting<number>(CARDIO_GOAL_KEY), [])
  if (!sessions || running === undefined) return null

  const target = goal ?? DEFAULT_CARDIO_GOAL
  const week = thisWeekCardio(sessions)
  const credit = Math.round(week.credit)
  const pct = Math.min(100, (credit / target) * 100)
  const planDone = planCardio ? planCardioDone(planCardio, sessions) : 0

  return (
    <section className="mb-4 rounded-xl border border-border bg-card px-4 py-3" aria-label="Cardio this week">
      {running && <RunningTimer session={running} />}

      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-medium">Cardio this week</h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {credit} / {target} min
        </span>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Weekly cardio target"
        aria-valuenow={credit}
        aria-valuemin={0}
        aria-valuemax={target}
      >
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {week.sessions === 0
          ? 'No cardio yet this week.'
          : `${week.sessions} ${week.sessions === 1 ? 'session' : 'sessions'}, ${Math.round(week.minutes)} min`}
        {week.vigorousMinutes > 0 && ` (${Math.round(week.vigorousMinutes)} hard, counted double)`}
        {credit >= target && ' · Target met'}
      </p>

      {planCardio && (
        <p className="mt-2 text-sm">
          <span className="text-muted-foreground">Plan: </span>
          {planCardio.sessions_per_week} × {describeTarget(planCardio)}
          <span className="text-muted-foreground tabular-nums"> · {Math.min(planDone, planCardio.sessions_per_week)} of {planCardio.sessions_per_week} done</span>
        </p>
      )}

      {!running && (
        <Button
          variant="outline"
          size="sm"
          className="mt-3 w-full"
          nativeButton={false}
          render={<Link to={planCardio?.activity ? `/cardio?activity=${planCardio.activity}` : '/cardio'} />}
        >
          <Plus /> Log cardio
        </Button>
      )}
      {!running && (
        <Button variant="ghost" size="sm" className="mt-1 w-full text-muted-foreground" nativeButton={false} render={<Link to="/cardio/import" />}>
          <Watch /> Import from Apple Watch
        </Button>
      )}
    </section>
  )
}

function RunningTimer({ session }: { session: CardioSession }) {
  const now = useNow(1000)
  const { activity, timer } = session
  if (!timer) return null
  return (
    <Link to="/cardio/live" className="-mx-1 mb-3 flex items-center gap-3 rounded-lg border border-primary bg-primary/10 px-3 py-2">
      <ActivityIcon activity={activity} className="size-5" />
      <span className="flex-1">
        <span className="block font-medium">{ACTIVITIES[activity].label} in progress</span>
        <span className="flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
          <Timer className="size-3.5" />
          {formatClock(elapsedSec(timer, now))}
          {timer.paused_at && ' · paused'}
        </span>
      </span>
      <ChevronRight className="size-4" />
    </Link>
  )
}
