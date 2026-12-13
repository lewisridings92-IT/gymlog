import { ArrowLeftRight, Check, Dumbbell, Minus, NotebookPen, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ExercisePicker } from '@/components/ExercisePicker'
import { NumberField } from '@/components/NumberField'
import { RestTimer, type RestState } from '@/components/RestTimer'
import { SessionSummary } from '@/components/SessionSummary'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { db, getSetting, setSetting } from '@/db/db'
import { useNow } from '@/hooks/useNow'
import { formatClock } from '@/lib/time'
import { getActivePlan } from '@/db/plans'
import { getProfile } from '@/db/profile'
import {
  addSet, discardSession, exerciseHint, finishSession, getInProgress, lastNote, type PersonalRecord,
  personalRecords, removeLastSet, saveSession, sessionStats, setExerciseNote, setSessionNote, startSession, swapExercise,
  updateSet,
} from '@/db/sessions'
import type { CardioTarget, Equipment, LoggedExercise, LoggedSet, PlanDay, WorkoutLog } from '@/db/types'
import { activityLabel, describeTarget } from '@/lib/cardio'
import { alternativesFor, findExercise, isTimed } from '@/lib/exercises'
import { parseRestSec } from '@/lib/generator/generate'
import { BLOCK_WEEKS_KEY, blockStart, blockStatus, DEFAULT_BLOCK_WEEKS } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { barWeight, describeLoading, platesPerSide, warmupSets } from '@/lib/warmup'

const REST_KEY = 'restTimer'

type Conflict = { current: WorkoutLog; wanted: PlanDay }

export function Workout() {
  const navigate = useNavigate()
  const { dayIndex } = useParams()
  const [log, setLog] = useState<WorkoutLog | null>(null)
  const [history, setHistory] = useState<WorkoutLog[]>([])
  const [conflict, setConflict] = useState<Conflict | null>(null)
  const [finished, setFinished] = useState<{ log: WorkoutLog; records: PersonalRecord[] } | null>(null)
  const [rest, setRestState] = useState<RestState | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [equipment, setEquipment] = useState<Equipment[]>([])
  // Whether a new session should be a deload (last week of the training block).
  const [deload, setDeload] = useState(false)
  // The plan's cardio finishers by day name, offered at the end of a session.
  const [finishers, setFinishers] = useState<Record<string, CardioTarget>>({})

  // Load or start the session. startSession is safe to call twice.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [plan, current, done, savedRest, profile, weeks] = await Promise.all([
        getActivePlan(),
        getInProgress(),
        db.logs.where('status').equals('complete').toArray(),
        getSetting<RestState>(REST_KEY),
        getProfile(),
        getSetting<number>(BLOCK_WEEKS_KEY),
      ])
      if (cancelled) return
      setHistory(done)
      setEquipment(profile?.equipment ?? [])
      const isDeload = !!plan && blockStatus(blockStart(plan), weeks ?? DEFAULT_BLOCK_WEEKS).deload
      setDeload(isDeload)
      setFinishers(Object.fromEntries((plan?.days ?? []).filter((d) => d.finisher).map((d) => [d.day_name, d.finisher!])))
      if (savedRest && savedRest.until > Date.now() - 60_000) setRestState(savedRest)

      const wanted = dayIndex !== undefined ? plan?.days[Number(dayIndex)] : undefined
      if (current) {
        if (wanted && wanted.day_name !== current.day_name) setConflict({ current, wanted })
        else setLog(current)
        return
      }
      if (!wanted) return navigate('/', { replace: true })
      const started = await startSession(wanted, done, { deload: isDeload })
      if (!cancelled) setLog(started)
    })()
    return () => {
      cancelled = true
    }
  }, [dayIndex, navigate])

  function setRest(next: RestState | null) {
    setRestState(next)
    setSetting(REST_KEY, next)
  }

  // Every change is saved straight away, so nothing is lost if the app closes.
  function change(next: WorkoutLog) {
    setLog(next)
    saveSession(next)
  }

  async function finish() {
    if (!log) return
    const done = await finishSession(log)
    setRest(null)
    setFinished({ log: done, records: personalRecords(done, history) })
  }

  async function discard() {
    if (!log?.id) return
    await discardSession(log.id)
    setRest(null)
    navigate('/', { replace: true })
  }

  if (finished) {
    return (
      <>
        <header className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">Session complete</h1>
          <p className="text-sm text-muted-foreground">{finished.log.day_name}</p>
        </header>
        <SessionSummary log={finished.log} records={finished.records} />
        {finishers[finished.log.day_name] && (
          <FinisherPrompt finisher={finishers[finished.log.day_name]} dayName={finished.log.day_name} className="mt-4" />
        )}
        <Button size="lg" variant={finishers[finished.log.day_name] ? 'outline' : 'default'} className="mt-4 w-full" nativeButton={false} render={<Link to="/" replace />}>
          Done
        </Button>
      </>
    )
  }

  if (conflict) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Unfinished session</CardTitle>
          <CardDescription>
            You have an unfinished {conflict.current.day_name} session from{' '}
            {new Date(conflict.current.date).toLocaleString(undefined, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button
            className="w-full"
            onClick={() => {
              setLog(conflict.current)
              setConflict(null)
              navigate('/workout', { replace: true })
            }}
          >
            Resume {conflict.current.day_name}
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={async () => {
              await discardSession(conflict.current.id!)
              setLog(await startSession(conflict.wanted, history, { deload }))
              setConflict(null)
            }}
          >
            Discard it and start {conflict.wanted.day_name}
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!log) return null

  const stats = sessionStats(log)
  return (
    <>
      <SessionHeader log={log} completed={stats.completedSets} total={stats.totalSets} onFinish={finish} />

      {log.deload && (
        <p className="mb-3 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Deload week.</span> Sets are halved and weights are about 10% lighter
          so you recover for the next block. Add sets back if you feel fresh.
        </p>
      )}

      <div className="space-y-3">
        {log.exercises.map((ex, i) => (
          <ExerciseCard
            key={`${ex.name}-${i}`}
            ex={ex}
            history={history}
            equipment={equipment}
            others={log.exercises.filter((_, k) => k !== i).map((e) => e.name)}
            onSwap={(name) => change(swapExercise(log, i, name, history))}
            onNote={(note) => change(setExerciseNote(log, i, note))}
            onSet={(j, patch) => {
              const next = updateSet(log, i, j, patch)
              change(next)
              if (patch.completed && sessionStats(next).completedSets < stats.totalSets) {
                const total = parseRestSec(ex.target_rest ?? '90 s')
                setRest({ until: Date.now() + total * 1000, total, label: ex.name })
              }
            }}
            onAddSet={() => change(addSet(log, i))}
            onRemoveSet={() => change(removeLastSet(log, i))}
          />
        ))}
      </div>

      {finishers[log.day_name] && (
        <p className="mt-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
          <span className="text-muted-foreground">Finisher after this session: </span>
          {describeTarget(finishers[log.day_name])}
        </p>
      )}

      <label className="mt-6 block">
        <span className="mb-1 block text-sm font-medium">Session notes</span>
        <NoteBox
          value={log.note ?? ''}
          onChange={(note) => change(setSessionNote(log, note))}
          placeholder="How did it go? Sleep, energy, anything to remember."
        />
      </label>

      <div className="mt-4 space-y-2">
        <Button size="lg" className="w-full" disabled={stats.completedSets === 0} onClick={finish}>
          Finish session
        </Button>
        {confirmDiscard ? (
          <div className="flex gap-2">
            <Button variant="destructive" className="flex-1" onClick={discard}>
              Yes, discard it
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setConfirmDiscard(false)}>
              Keep it
            </Button>
          </div>
        ) : (
          <Button variant="ghost" className="w-full text-muted-foreground" onClick={() => setConfirmDiscard(true)}>
            Discard session
          </Button>
        )}
      </div>

      {rest && (
        <RestTimer
          rest={rest}
          onAdjust={(s) => setRest({ ...rest, until: rest.until + s * 1000, total: Math.max(1, rest.total + s) })}
          onDone={() => setRest(null)}
        />
      )}
    </>
  )
}

function SessionHeader({
  log, completed, total, onFinish,
}: { log: WorkoutLog; completed: number; total: number; onFinish: () => void }) {
  const now = useNow()
  return (
    <header className="sticky top-0 z-10 -mx-4 mb-4 border-b border-border bg-background/95 px-4 pt-[env(safe-area-inset-top)] pb-3 backdrop-blur">
      <div className="flex items-center gap-3 pt-2">
        <div className="flex-1">
          <h1 className="text-xl font-semibold tracking-tight">{log.day_name}</h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatClock((now - new Date(log.date).getTime()) / 1000)} · {completed}/{total} sets
          </p>
        </div>
        <Button size="sm" disabled={completed === 0} onClick={onFinish}>
          Finish
        </Button>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary transition-[width]" style={{ width: `${total ? (completed / total) * 100 : 0}%` }} />
      </div>
    </header>
  )
}

type Panel = 'swap' | 'warmup' | 'note' | null

function ExerciseCard({
  ex, history, equipment, others, onSet, onAddSet, onRemoveSet, onSwap, onNote,
}: {
  ex: LoggedExercise
  history: WorkoutLog[]
  equipment: Equipment[]
  others: string[] // the session's other exercises, left out of swap suggestions
  onSet: (setIndex: number, patch: Partial<LoggedSet>) => void
  onAddSet: () => void
  onRemoveSet: () => void
  onSwap: (name: string) => void
  onNote: (note: string) => void
}) {
  const hint = useMemo(() => exerciseHint(ex, history), [ex, history])
  const previousNote = useMemo(() => lastNote(ex.name, history), [ex.name, history])
  const [panel, setPanel] = useState<Panel>(null)
  const timed = isTimed(ex.name)
  const allDone = ex.sets.every((s) => s.completed)
  const bar = barWeight(findExercise(ex.name)?.equipment ?? 'Bodyweight')
  const toggle = (p: Panel) => setPanel(panel === p ? null : p)

  return (
    <section className={cn('rounded-xl border border-border bg-card', allDone && 'opacity-70')}>
      <div className="px-4 pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-medium">{ex.name}</h2>
          <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
            {ex.target_sets} × {ex.target_reps}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          RIR {ex.target_rir}
          {ex.target_rest && ` · Rest ${ex.target_rest}`}
        </p>
        {ex.swapped_from && <p className="text-xs text-muted-foreground">Swapped in for {ex.swapped_from}</p>}
        {hint.note && <p className="mt-1 text-xs text-muted-foreground italic">{hint.note}</p>}
        {previousNote && !ex.note && (
          <p className="mt-1 text-xs text-muted-foreground">
            <NotebookPen className="mr-1 inline size-3" />
            Last time: {previousNote}
          </p>
        )}
        <div className="mt-1 -ml-2 flex flex-wrap gap-1">
          <Button variant={panel === 'swap' ? 'secondary' : 'ghost'} size="sm" aria-expanded={panel === 'swap'} onClick={() => toggle('swap')}>
            <ArrowLeftRight /> Swap
          </Button>
          {bar !== null && (
            <Button
              variant={panel === 'warmup' ? 'secondary' : 'ghost'}
              size="sm"
              aria-expanded={panel === 'warmup'}
              onClick={() => toggle('warmup')}
            >
              <Dumbbell /> Warm-up & plates
            </Button>
          )}
          <Button
            variant={panel === 'note' || ex.note ? 'secondary' : 'ghost'}
            size="sm"
            aria-expanded={panel === 'note'}
            onClick={() => toggle('note')}
          >
            <NotebookPen /> {ex.note ? 'Note' : 'Add note'}
          </Button>
        </div>
        {panel === 'note' && (
          <div className="mt-2">
            <NoteBox autoFocus value={ex.note ?? ''} onChange={onNote} placeholder={previousNote ?? 'e.g. seat on 4, use the blue handle'} />
          </div>
        )}
        {panel === 'warmup' && bar !== null && <WarmupPanel workKg={ex.sets[0]?.weight ?? 0} bar={bar} />}
      </div>
      {panel === 'swap' && (
        <SwapPanel
          name={ex.name}
          equipment={equipment}
          others={others}
          logged={ex.sets.some((s) => s.completed)}
          onPick={(name) => {
            onSwap(name)
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      )}

      <div className="px-2 pt-2 pb-1">
        <div className="grid grid-cols-[2rem_1fr_1fr_2.75rem] gap-2 px-2 pb-1 text-xs text-muted-foreground">
          <span>Set</span>
          <span className="text-center">kg</span>
          <span className="text-center">{timed ? 'sec' : 'reps'}</span>
          <span />
        </div>
        {ex.sets.map((s, j) => (
          <div
            key={j}
            className={cn('grid grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-2 rounded-lg px-2 py-1', s.completed && 'bg-primary/10')}
          >
            <span className="text-sm text-muted-foreground tabular-nums">{j + 1}</span>
            <NumberField
              decimal
              value={s.weight}
              placeholder="0"
              aria-label={`Set ${j + 1} weight in kg`}
              onChange={(weight) => onSet(j, { weight })}
            />
            <NumberField
              value={s.reps}
              placeholder={String(hint.repsPlaceholder[j])}
              aria-label={`Set ${j + 1} ${timed ? 'seconds' : 'reps'}`}
              onChange={(reps) => onSet(j, { reps })}
            />
            <button
              type="button"
              role="checkbox"
              aria-checked={s.completed}
              aria-label={`Set ${j + 1} done`}
              // Ticking an empty set fills in the suggested reps.
              onClick={() =>
                onSet(j, s.completed ? { completed: false } : { completed: true, reps: s.reps || hint.repsPlaceholder[j] })
              }
              className={cn(
                'flex h-10 items-center justify-center rounded-lg border border-border',
                s.completed && 'border-primary bg-primary text-primary-foreground',
              )}
            >
              <Check className="size-5" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex gap-2 px-4 pt-1 pb-3">
        <Button variant="ghost" size="sm" onClick={onAddSet}>
          <Plus /> Add set
        </Button>
        <Button variant="ghost" size="sm" disabled={ex.sets.length <= 1} onClick={onRemoveSet}>
          <Minus /> Remove set
        </Button>
      </div>
    </section>
  )
}

// Suggested stand-ins for an exercise (same muscle and movement first), or
// any exercise from the library.
function SwapPanel({
  name, equipment, others, logged, onPick, onClose,
}: {
  name: string
  equipment: Equipment[]
  others: string[]
  logged: boolean
  onPick: (name: string) => void
  onClose: () => void
}) {
  const [browsing, setBrowsing] = useState(false)
  const suggestions = useMemo(
    () => alternativesFor(name, equipment, others).filter((e) => equipment.includes(e.equipment)).slice(0, 5),
    [name, equipment, others],
  )
  const muscle = findExercise(name)?.muscle_group ?? 'Chest'

  if (browsing) {
    return (
      <ExercisePicker
        title="Swap for"
        equipment={equipment}
        exclude={[name, ...others]}
        initialMuscle={muscle}
        onPick={onPick}
        onClose={onClose}
      />
    )
  }
  return (
    <div className="mx-3 mt-2 rounded-lg border border-border p-2">
      <p className="px-2 pb-1 text-xs text-muted-foreground">
        Swap {name} for{logged ? ' (sets already ticked for it will be cleared)' : ''}:
      </p>
      <ul>
        {suggestions.map((e) => (
          <li key={e.name}>
            <button
              type="button"
              onClick={() => onPick(e.name)}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-muted"
            >
              <ArrowLeftRight className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1">
                {e.name}
                <span className="block text-xs text-muted-foreground">
                  {e.equipment}
                  {e.custom ? ' · Yours' : ''}
                </span>
              </span>
            </button>
          </li>
        ))}
        {suggestions.length === 0 && (
          <li className="px-2 py-2 text-sm text-muted-foreground">No close matches for your equipment.</li>
        )}
      </ul>
      <div className="flex gap-2 pt-1">
        <Button variant="outline" size="sm" className="flex-1" onClick={() => setBrowsing(true)}>
          Choose another
        </Button>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

// Ramp-up sets for the first working weight, with the plates for each side.
function WarmupPanel({ workKg, bar }: { workKg: number; bar: number }) {
  if (!workKg) {
    return <p className="mt-2 text-xs text-muted-foreground">Enter your working weight in set 1 to see warm-ups and plates.</p>
  }
  const sets = warmupSets(workKg, bar)
  const plates = (kg: number) => {
    const loading = platesPerSide(kg, bar)
    return describeLoading(loading) + (loading.remainder ? ` (${loading.remainder} kg short)` : '')
  }
  return (
    <div className="mt-2 rounded-lg border border-border px-3 py-2 text-sm">
      <p className="mb-1 text-xs text-muted-foreground">Plates per side on a {bar} kg bar</p>
      <table className="w-full tabular-nums">
        <tbody>
          {sets.map((s, i) => (
            <tr key={i} className="text-muted-foreground">
              <td className="py-0.5">Warm-up {i + 1}</td>
              <td className="py-0.5 text-right">
                {s.weight} kg × {s.reps}
              </td>
              <td className="py-0.5 pl-3 text-right text-xs">{plates(s.weight)}</td>
            </tr>
          ))}
          <tr className="font-medium">
            <td className="pt-1">Working</td>
            <td className="pt-1 text-right">{workKg} kg</td>
            <td className="pt-1 pl-3 text-right text-xs">{plates(workKg)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

// Multi-line note that saves as you type. 16px text stops iPhone zooming in.
function NoteBox({
  value, onChange, placeholder, autoFocus,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  autoFocus?: boolean
}) {
  return (
    <textarea
      value={value}
      rows={2}
      maxLength={500}
      autoFocus={autoFocus}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-base placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
    />
  )
}

// After a session with a cardio finisher: start it on the timer.
function FinisherPrompt({ finisher, dayName, className }: { finisher: CardioTarget; dayName: string; className?: string }) {
  const to = `/cardio?activity=${finisher.activity}&for=${encodeURIComponent(dayName)}`
  return (
    <div className={cn('rounded-xl border border-primary bg-primary/10 px-4 py-3', className)}>
      <p className="font-medium">Finisher: {describeTarget(finisher)}</p>
      <p className="mb-3 text-sm text-muted-foreground">Keep it {finisher.intensity} so it doesn't eat into your recovery.</p>
      <Button size="lg" className="w-full" nativeButton={false} render={<Link to={to} replace />}>
        Start {activityLabel(finisher.activity).toLowerCase()}
      </Button>
    </div>
  )
}
