import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Clock, Play, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { CardioCard } from '@/components/CardioCard'
import { DayNameField, RenameDayButton } from '@/components/DayName'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { backupDue, daysSince, lastBackupAt } from '@/db/backup'
import { db, getSetting } from '@/db/db'
import { generateAndSavePlan, getActivePlan } from '@/db/plans'
import { getProfile } from '@/db/profile'
import { completedCardio } from '@/db/cardio'
import { getInProgress } from '@/db/sessions'
import { estimateDayMinutes } from '@/lib/generator/generate'
import { goalLabel } from '@/lib/options'
import { BLOCK_WEEKS_KEY, blockStart, blockStatus, DEFAULT_BLOCK_WEEKS, nextDayIndex } from '@/lib/schedule'
import { compactKg, totalVolume } from '@/lib/stats'
import { SessionList } from '@/components/SessionList'

export function Dashboard() {
  const profile = useLiveQuery(getProfile, [])
  const plan = useLiveQuery(getActivePlan, [])
  const logs = useLiveQuery(() => db.logs.where('status').equals('complete').toArray(), [])
  const inProgress = useLiveQuery(getInProgress, [])
  const cardio = useLiveQuery(completedCardio, [])
  const lastBackup = useLiveQuery(lastBackupAt, [])
  const blockWeeks = useLiveQuery(() => getSetting<number>(BLOCK_WEEKS_KEY), [])
  const [busy, setBusy] = useState(false)

  const goal = profile?.goals[0]
  const next = plan && logs ? nextDayIndex(plan.days, logs) : -1
  const block = plan ? blockStatus(blockStart(plan), blockWeeks ?? DEFAULT_BLOCK_WEEKS) : null
  const blockLabel = block && (block.over ? 'Block finished' : `Week ${block.week} of ${block.weeks}${block.deload ? ' · deload' : ''}`)
  return (
    <>
      <PageHeader
        title={goal ? `${goalLabel(goal)} Block` : 'ApexForm'}
        subtitle={profile ? [blockLabel, `${profile.frequency} days a week`, `${profile.session_length} min sessions`].filter(Boolean).join(' · ') : undefined}
      />

      <div className="mb-4 grid grid-cols-3 gap-2">
        <Stat label="Sessions" value={logs?.length ?? '…'} />
        <Stat label="Volume (kg)" value={logs ? compactKg(totalVolume(logs)) : '…'} />
        <Stat label="Plan days" value={plan?.days.length ?? '–'} />
      </div>

      {logs && lastBackup !== undefined && backupDue(lastBackup, logs.length) && (
        <Link
          to="/settings"
          className="mb-4 flex items-center gap-3 rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3"
        >
          <ShieldAlert className="size-5 text-destructive" />
          <span className="flex-1">
            <span className="block font-medium">Back up your data</span>
            <span className="block text-sm text-muted-foreground">
              {lastBackup
                ? `Last backup ${daysSince(lastBackup)} days ago.`
                : 'Your workouts only exist on this phone.'}{' '}
              Save a copy to iCloud Drive.
            </span>
          </span>
          <ChevronRight className="size-4" />
        </Link>
      )}

      {inProgress && (
        <Link
          to="/workout"
          className="mb-4 flex items-center gap-3 rounded-xl border border-primary bg-primary/10 px-4 py-3"
        >
          <Play className="size-5" />
          <span className="flex-1">
            <span className="block font-medium">Resume {inProgress.day_name}</span>
            <span className="block text-sm text-muted-foreground">
              Started {new Date(inProgress.date).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
            </span>
          </span>
          <ChevronRight className="size-4" />
        </Link>
      )}

      {plan && !inProgress && next >= 0 && (
        <Link
          to={`/workout/${next}`}
          className="mb-4 flex items-center gap-3 rounded-xl border border-primary bg-primary/10 px-4 py-4"
        >
          <Play className="size-6" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium tracking-wide text-muted-foreground uppercase">Next up</span>
            <span className="block truncate text-lg font-semibold">{plan.days[next].day_name}</span>
            <span className="block text-sm text-muted-foreground">
              {plan.days[next].focus} · ~{estimateDayMinutes(plan.days[next])} min
              {block?.deload && ' · deload week'}
            </span>
          </span>
          <ChevronRight className="size-5" />
        </Link>
      )}

      {plan !== undefined && <CardioCard planCardio={plan?.cardio} />}

      {block?.over && (
        <Link to="/plan" className="mb-4 flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <span className="flex-1">
            <span className="block font-medium">Your {block.weeks}-week block is finished</span>
            <span className="block text-sm text-muted-foreground">Start a new block, or regenerate your plan, on the Plan tab.</span>
          </span>
          <ChevronRight className="size-4" />
        </Link>
      )}

      {plan === null && (
        <Card>
          <CardHeader>
            <CardTitle>No plan yet</CardTitle>
            <CardDescription>Generate one from your profile and anchor lifts, or build your own.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button
              className="w-full"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                await generateAndSavePlan().finally(() => setBusy(false))
              }}
            >
              Generate plan
            </Button>
            <Button variant="outline" className="w-full" nativeButton={false} render={<Link to="/plan/build" />}>
              Create my own plan
            </Button>
          </CardContent>
        </Card>
      )}

      {plan && (
        <section className="mb-6">
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">{plan.name}</h2>
          <div className="space-y-2">
            {plan.days.map((day, i) => (
              // By position, so renaming a day doesn't lose the field.
              <DayRow key={i} planId={plan.id!} index={i} name={day.day_name}>
              <Link
                to={`/workout/${i}`}
                aria-label={`Start ${day.day_name}`}
                className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-4 pl-1"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{day.day_name}</span>
                    {i === next && !inProgress && (
                      <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[0.65rem] font-medium text-primary uppercase">Next</span>
                    )}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {day.exercises.slice(0, 3).map((e) => e.name).join(', ')}
                    {day.exercises.length > 3 && ` +${day.exercises.length - 3}`}
                  </span>
                </span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                  <Clock className="size-3.5" />~{estimateDayMinutes(day)}
                </span>
                <span className="flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
                  <Play className="size-3" /> Start
                </span>
              </Link>
              </DayRow>
            ))}
          </div>
        </section>
      )}

      {logs && cardio && logs.length + cardio.length > 0 && (
        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-sm font-medium text-muted-foreground">Recent sessions</h2>
            <Link to="/history" className="text-sm text-muted-foreground">See all</Link>
          </div>
          <SessionList logs={logs} cardio={cardio} limit={5} />
        </section>
      )}
    </>
  )
}

// A day card on Home: a pencil to rename the day, then the link that starts it.
function DayRow({ planId, index, name, children }: { planId: number; index: number; name: string; children: React.ReactNode }) {
  const [renaming, setRenaming] = useState(false)
  return (
    <div className="flex items-center rounded-xl border border-border bg-card">
      {renaming ? (
        <DayNameField planId={planId} index={index} name={name} onDone={() => setRenaming(false)} className="flex-1 px-4 py-3" />
      ) : (
        <>
          <RenameDayButton name={name} onClick={() => setRenaming(true)} className="ml-2" />
          {children}
        </>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-3">
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}
