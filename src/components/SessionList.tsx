import { ChevronRight, Dumbbell } from 'lucide-react'
import { Link } from 'react-router'
import { ActivityIcon } from '@/components/ActivityIcon'
import { sessionStats } from '@/db/sessions'
import type { CardioSession, WorkoutLog } from '@/db/types'
import { ACTIVITIES, formatDistance, pace } from '@/lib/cardio'
import { compactKg } from '@/lib/stats'
import { formatClock } from '@/lib/time'

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

type Item = { kind: 'strength'; log: WorkoutLog } | { kind: 'cardio'; session: CardioSession }

// Finished strength and cardio sessions, newest first. Used on Home and in History.
export function SessionList({ logs, cardio = [], limit }: { logs: WorkoutLog[]; cardio?: CardioSession[]; limit?: number }) {
  const items: Item[] = [
    ...logs.map((log) => ({ kind: 'strength' as const, log })),
    ...cardio.filter((s) => s.status === 'complete').map((session) => ({ kind: 'cardio' as const, session })),
  ]
  const date = (i: Item) => (i.kind === 'strength' ? i.log.date : i.session.date)
  const sorted = items.sort((a, b) => date(b).localeCompare(date(a))).slice(0, limit)
  if (!sorted.length) {
    return <p className="text-sm text-muted-foreground">No sessions yet. Finished workouts and cardio appear here.</p>
  }
  return (
    <ul className="space-y-2">
      {sorted.map((item) => (item.kind === 'strength' ? <StrengthRow key={`s${item.log.id}`} log={item.log} /> : <CardioRow key={`c${item.session.id}`} session={item.session} />))}
    </ul>
  )
}

function StrengthRow({ log }: { log: WorkoutLog }) {
  const s = sessionStats(log)
  return (
    <li>
      <Link to={`/history/${log.id}`} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <Dumbbell className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="flex-1">
          <span className="block font-medium">{log.day_name}</span>
          <span className="block text-sm text-muted-foreground tabular-nums">
            {day(log.date)} · {log.duration_min} min · {s.completedSets} sets · {compactKg(s.volume)} kg
          </span>
        </span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>
    </li>
  )
}

function CardioRow({ session }: { session: CardioSession }) {
  const p = pace(session.activity, session.distance_m, session.duration_sec)
  return (
    <li>
      <Link to={`/cardio/${session.id}`} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <ActivityIcon activity={session.activity} className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1">
          <span className="block font-medium">{ACTIVITIES[session.activity].label}</span>
          <span className="block text-sm text-muted-foreground tabular-nums">
            {day(session.date)} · {formatClock(session.duration_sec)}
            {session.distance_m ? ` · ${formatDistance(session.activity, session.distance_m)}` : ''}
            {p ? ` · ${p}` : ''}
          </span>
        </span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>
    </li>
  )
}
