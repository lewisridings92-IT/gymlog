import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { ActivityIcon } from '@/components/ActivityIcon'
import { ConfirmButton } from '@/components/ConfirmButton'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { deleteCardio } from '@/db/cardio'
import { db } from '@/db/db'
import { ACTIVITIES, effortLabel, formatDistance, isVigorous, pace } from '@/lib/cardio'
import { formatClock } from '@/lib/time'

export function CardioDetail() {
  const navigate = useNavigate()
  const id = Number(useParams().id)
  const session = useLiveQuery(() => db.cardio.get(id), [id])

  if (session === undefined) return null // loading, or deleted
  const p = pace(session.activity, session.distance_m, session.duration_sec)
  const rows: [string, string][] = [
    ['Time', formatClock(session.duration_sec)],
    ...(session.distance_m ? [['Distance', formatDistance(session.activity, session.distance_m)] as [string, string]] : []),
    ...(p ? [['Pace', p] as [string, string]] : []),
    ...(session.effort ? [['Effort', `${session.effort}/10 · ${effortLabel(session.effort)}`] as [string, string]] : []),
    ...(session.avg_hr ? [['Avg heart rate', `${session.avg_hr} bpm`] as [string, string]] : []),
    ...(session.calories ? [['Calories', `${session.calories} kcal`] as [string, string]] : []),
    ...(session.intervals
      ? [['Intervals', `${session.intervals.rounds} × ${session.intervals.work_sec} s / ${session.intervals.rest_sec} s`] as [string, string]]
      : []),
  ]

  return (
    <>
      <Button variant="ghost" size="sm" className="-ml-2 mb-2" nativeButton={false} render={<Link to="/history" />}>
        <ChevronLeft /> History
      </Button>
      <header className="mb-4 flex items-center gap-3">
        <ActivityIcon activity={session.activity} className="size-6 text-muted-foreground" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{ACTIVITIES[session.activity].label}</h1>
          <p className="text-sm text-muted-foreground">
            {new Date(session.date).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
            {session.finisher_for && ` · after ${session.finisher_for}`}
            {session.source && ' · from Apple Watch'}
          </p>
        </div>
      </header>

      <Card>
        <CardContent>
          <dl className="divide-y divide-border text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-2">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          {isVigorous(session) && (
            <p className="mt-2 text-xs text-muted-foreground">Hard effort: counts double towards your weekly cardio target.</p>
          )}
          {session.note && <p className="mt-3 text-sm whitespace-pre-line text-muted-foreground italic">“{session.note}”</p>}
        </CardContent>
      </Card>

      <ConfirmButton
        variant="ghost"
        className="mt-6 w-full text-muted-foreground"
        confirmLabel="Tap again to delete"
        onConfirm={async () => {
          navigate('/history', { replace: true })
          await deleteCardio(id)
        }}
      >
        Delete session
      </ConfirmButton>
    </>
  )
}
