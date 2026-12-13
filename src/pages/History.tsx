import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { CardioWeeksChart, PaceChart, ProgressChart, VolumeChart } from '@/components/charts'
import { NativeSelect } from '@/components/NativeSelect'
import { PageHeader } from '@/components/PageHeader'
import { SessionList } from '@/components/SessionList'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { completedCardio } from '@/db/cardio'
import { db } from '@/db/db'
import type { CardioActivity, CardioSession, WorkoutLog } from '@/db/types'
import { activitiesWithPace, activityLabel, fasterIsLower, formatPace, paceTrend, weeklyCardio } from '@/lib/cardio'
import { exerciseProgress, loggedExercises, shortDate, weeklyVolume } from '@/lib/stats'
import { cn } from '@/lib/utils'

const completedLogs = () => db.logs.where('status').equals('complete').toArray()

export function History() {
  const logs = useLiveQuery(completedLogs, [])
  const cardio = useLiveQuery(completedCardio, [])
  const [tab, setTab] = useState<'sessions' | 'progress'>('sessions')

  if (!logs || !cardio) return null

  return (
    <>
      <PageHeader title="History" />
      <div role="tablist" className="mb-4 grid grid-cols-2 rounded-lg bg-muted p-1">
        {(['sessions', 'progress'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              'rounded-md py-1.5 text-sm font-medium text-muted-foreground capitalize',
              tab === t && 'bg-background text-foreground shadow-sm',
            )}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'sessions' ? <SessionList logs={logs} cardio={cardio} /> : <Progress logs={logs} cardio={cardio} />}
    </>
  )
}

function Progress({ logs, cardio }: { logs: WorkoutLog[]; cardio: CardioSession[] }) {
  const exercises = loggedExercises(logs)
  const [picked, setPicked] = useState<string>()
  const [showTable, setShowTable] = useState(false)
  const name = picked && exercises.includes(picked) ? picked : exercises[0]
  const points = name ? exerciseProgress(name, logs) : []
  const first = points[0]
  const latest = points.at(-1)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Exercise progress</CardTitle>
          <CardDescription>Estimated 1RM uses the Epley formula on your best set each session.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {exercises.length === 0 ? (
            <p className="text-sm text-muted-foreground">Log a weighted exercise to see its progress.</p>
          ) : (
            <>
              <NativeSelect aria-label="Exercise" value={name} onChange={(e) => setPicked(e.target.value)}>
                {exercises.map((n) => <option key={n} value={n}>{n}</option>)}
              </NativeSelect>

              {latest && first && (
                <div className="grid grid-cols-2 gap-2">
                  <Tile label="Estimated 1RM" value={`${Math.round(latest.e1rm)} kg`} />
                  <Tile
                    label={points.length > 1 ? `Since ${shortDate(first.date)}` : 'Sessions'}
                    value={points.length > 1 ? signed(latest.e1rm - first.e1rm) : '1'}
                  />
                </div>
              )}

              {points.length >= 2 ? (
                <>
                  <ProgressChart points={points} />
                  <Button variant="ghost" size="sm" onClick={() => setShowTable(!showTable)}>
                    {showTable ? 'Hide table' : 'Show as table'}
                  </Button>
                  {showTable && (
                    <table className="w-full text-sm tabular-nums">
                      <thead className="text-xs text-muted-foreground">
                        <tr><th className="text-left font-normal">Date</th><th className="text-right font-normal">Best set</th><th className="text-right font-normal">Top kg</th><th className="text-right font-normal">e1RM</th></tr>
                      </thead>
                      <tbody>
                        {[...points].reverse().map((p) => (
                          <tr key={p.date} className="border-t border-border">
                            <td className="py-1.5">{shortDate(p.date)}</td>
                            <td className="text-right">{p.topSet.weight} × {p.topSet.reps}</td>
                            <td className="text-right">{p.topWeight}</td>
                            <td className="text-right">{Math.round(p.e1rm)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Log this exercise in 2 or more sessions to see a chart.</p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weekly volume</CardTitle>
          <CardDescription>Weight × reps over completed sets, last 12 weeks.</CardDescription>
        </CardHeader>
        <CardContent>
          <VolumeChart weeks={weeklyVolume(logs)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weekly cardio</CardTitle>
          <CardDescription>Minutes per week, last 12 weeks. Hard sessions (effort 7+) count double towards your target.</CardDescription>
        </CardHeader>
        <CardContent>
          {cardio.length ? <CardioWeeksChart weeks={weeklyCardio(cardio)} /> : <p className="text-sm text-muted-foreground">Log cardio to see it here.</p>}
        </CardContent>
      </Card>

      <PaceCard cardio={cardio} />
    </div>
  )
}

// Pace over time for one activity, e.g. your 5 km runs getting faster.
function PaceCard({ cardio }: { cardio: CardioSession[] }) {
  const activities = activitiesWithPace(cardio)
  const [picked, setPicked] = useState<CardioActivity>()
  const activity = picked && activities.includes(picked) ? picked : activities[0]
  const points = activity ? paceTrend(cardio, activity) : []
  const best = points.length
    ? points.reduce((a, b) => ((fasterIsLower(activity!) ? b.pace < a.pace : b.pace > a.pace) ? b : a))
    : null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pace</CardTitle>
        <CardDescription>For sessions with a distance. Higher on the chart is faster.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!activity ? (
          <p className="text-sm text-muted-foreground">Add a distance when you log a run, ride, row or swim to see your pace.</p>
        ) : (
          <>
            {activities.length > 1 && (
              <NativeSelect aria-label="Activity" value={activity} onChange={(e) => setPicked(e.target.value as CardioActivity)}>
                {activities.map((a) => <option key={a} value={a}>{activityLabel(a)}</option>)}
              </NativeSelect>
            )}
            {best && (
              <div className="grid grid-cols-2 gap-2">
                <Tile label="Latest" value={formatPace(activity, points.at(-1)!.pace)} />
                <Tile label={`Best (${shortDate(best.date)})`} value={formatPace(activity, best.pace)} />
              </div>
            )}
            {points.length >= 2 ? (
              <PaceChart activity={activity} points={points} />
            ) : (
              <p className="text-sm text-muted-foreground">Log 2 or more {activityLabel(activity).toLowerCase()} sessions with a distance to see a chart.</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/50 px-3 py-2">
      <div className="text-xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}

function signed(n: number): string {
  const r = Math.round(n * 10) / 10
  return `${r > 0 ? '+' : r < 0 ? '−' : '±'}${Math.abs(r)} kg`
}
