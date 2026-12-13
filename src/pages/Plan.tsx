import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronDown, Clock, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ConfirmButton } from '@/components/ConfirmButton'
import { ExercisePicker } from '@/components/ExercisePicker'
import { DayNameField, RenameDayButton } from '@/components/DayName'
import { NameField } from '@/components/NameField'
import { FinisherEditor, FinisherLine, PlanCardioCard } from '@/components/PlanCardio'
import { showToast } from '@/lib/toast'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  addPlanExercise, generateAndSavePlan, getActivePlan, isCustomPlan, removePlanExercise, renameActivePlan, restartBlock,
  restorePlanExercise,
} from '@/db/plans'
import { getSetting } from '@/db/db'
import { getProfile } from '@/db/profile'
import type { Equipment, PlanDay } from '@/db/types'
import { countLabel } from '@/lib/customPlan'
import { estimateDayMinutes } from '@/lib/generator/generate'
import { MAX_PLAN_NAME } from '@/lib/planNames'
import { BLOCK_WEEKS_KEY, blockStart, blockStatus, DEFAULT_BLOCK_WEEKS } from '@/lib/schedule'
import { cn } from '@/lib/utils'

export function Plan() {
  const plan = useLiveQuery(getActivePlan, [])
  const profile = useLiveQuery(getProfile, [])
  const [open, setOpen] = useState<number | null>(0)
  const [busy, setBusy] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [showSummary, setShowSummary] = useState(false)
  const blockWeeks = useLiveQuery(() => getSetting<number>(BLOCK_WEEKS_KEY), [])

  async function regenerate() {
    setBusy(true)
    try {
      await generateAndSavePlan()
      setOpen(0)
    } finally {
      setBusy(false)
    }
  }

  if (plan === undefined) return null

  if (!plan) {
    return (
      <>
        <PageHeader title="Plan" />
        <Card>
          <CardHeader>
            <CardTitle>No plan yet</CardTitle>
            <CardDescription>Generate one from your profile and anchor lifts, or build your own.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button className="w-full" disabled={busy} onClick={regenerate}>
              Generate plan
            </Button>
            <Button variant="outline" className="w-full" nativeButton={false} render={<Link to="/plan/build" />}>
              Create my own plan
            </Button>
          </CardContent>
        </Card>
      </>
    )
  }

  const custom = isCustomPlan(plan)
  const block = blockStatus(blockStart(plan), blockWeeks ?? DEFAULT_BLOCK_WEEKS)

  return (
    <>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Badge variant="secondary" className="mb-2">{plan.block_type}</Badge>
          {renaming ? (
            <NameField
              label="Plan name"
              value={plan.name}
              maxLength={MAX_PLAN_NAME}
              autoFocus
              onSave={(name) => renameActivePlan(plan.id!, name)}
              onDone={() => setRenaming(false)}
            />
          ) : (
            <div className="flex items-start gap-1">
              <h1 className="text-2xl font-semibold tracking-tight">{plan.name}</h1>
              <Button variant="ghost" size="icon-sm" className="mt-0.5 shrink-0 text-muted-foreground" aria-label="Rename plan" onClick={() => setRenaming(true)}>
                <Pencil />
              </Button>
            </div>
          )}
        </div>
        {custom ? (
          <Button variant="outline" size="sm" nativeButton={false} render={<Link to="/plan/build?from=active" />}>
            <Pencil />
            Edit plan
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled={busy} onClick={regenerate}>
            <RefreshCw className={cn(busy && 'animate-spin')} />
            Regenerate
          </Button>
        )}
      </div>
      {/* The generated summary is long, so it starts as two lines. */}
      <div className="mb-3 text-sm text-muted-foreground">
        <p className={cn(!showSummary && 'line-clamp-2')}>{plan.summary}</p>
        {plan.summary.length > 110 && (
          <button type="button" className="mt-0.5 text-foreground underline-offset-2 hover:underline" onClick={() => setShowSummary(!showSummary)}>
            {showSummary ? 'Less' : 'More'}
          </button>
        )}
      </div>

      <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-sm">
        <span>
          {block.over ? (
            <span className="font-medium">Block finished ({block.weeks} weeks)</span>
          ) : (
            <>
              <span className="font-medium">Week {block.week} of {block.weeks}</span>
              <span className="text-muted-foreground">
                {block.deload ? ' · deload week: fewer sets, lighter weights' : block.week === block.weeks - 1 ? ' · deload next week' : ''}
              </span>
            </>
          )}
        </span>
        <ConfirmButton
          variant={block.over ? 'default' : 'ghost'}
          size="sm"
          confirmLabel="Tap again"
          onConfirm={async () => {
            await restartBlock(plan.id!)
            showToast({ text: `New ${block.weeks}-week block started`, duration: 3000 })
          }}
        >
          {block.over ? 'Start new block' : 'Restart'}
        </ConfirmButton>
      </div>

      <div className="space-y-2">
        {plan.days.map((day, i) => (
          <DayCard
            // By position, so renaming a day doesn't close it.
            key={i}
            planId={plan.id!}
            equipment={profile?.equipment ?? []}
            day={day}
            index={i}
            custom={custom}
            open={open === i}
            onToggle={() => setOpen(open === i ? null : i)}
          />
        ))}
      </div>

      <PlanCardioCard key={JSON.stringify(plan.cardio ?? null)} planId={plan.id!} cardio={plan.cardio} />

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Want a different plan?</CardTitle>
          <CardDescription>
            {custom
              ? 'This is your own plan. It is never replaced unless you choose to here.'
              : 'Build your own plan using exercises from the library, or start from this one and change it.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {!custom && (
            <Button variant="outline" className="w-full" nativeButton={false} render={<Link to="/plan/build?from=active" />}>
              <Pencil />
              Customise this plan
            </Button>
          )}
          <Button variant="outline" className="w-full" nativeButton={false} render={<Link to="/plan/build" />}>
            <Plus />
            Create a new plan from scratch
          </Button>
          {custom && (
            <ConfirmButton
              variant="outline"
              className="w-full"
              disabled={busy}
              confirmLabel="Tap again to replace your plan"
              onConfirm={regenerate}
            >
              <RefreshCw className={cn(busy && 'animate-spin')} />
              Generate a plan for me instead
            </ConfirmButton>
          )}
        </CardContent>
      </Card>
    </>
  )
}

function DayCard({
  planId, equipment, day, index, custom, open, onToggle,
}: {
  planId: number
  equipment: Equipment[]
  day: PlanDay
  index: number
  custom: boolean
  open: boolean
  onToggle: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [picking, setPicking] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const names = day.exercises.map((e) => e.name)

  function stopEditing() {
    setEditing(false)
    setPicking(false)
  }

  async function add(name: string) {
    await addPlanExercise(planId, index, name)
    setPicking(false)
  }

  return (
    <section className="rounded-xl border border-border bg-card">
      {renaming ? (
        <DayNameField planId={planId} index={index} name={day.day_name} onDone={() => setRenaming(false)} className="px-4 py-3" />
      ) : (
        <div className="flex items-center">
          <RenameDayButton name={day.day_name} onClick={() => setRenaming(true)} className="ml-2" />
          <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-4 pl-1 text-left">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{day.day_name}</span>
              <span className="block text-sm text-muted-foreground">
                {day.focus} · {countLabel(day.exercises.length, 'exercise')}
              </span>
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
              <Clock className="size-3.5" />~{estimateDayMinutes(day)} min
            </span>
            <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
          </button>
        </div>
      )}

      {open && (
        <div className="border-t border-border">
          <div className="flex items-center justify-between gap-3 px-4 pt-3">
            <span className="text-xs text-muted-foreground">
              {editing && (custom
                ? 'Changes save straight away. Use Edit plan to change sets, reps and rest.'
                : 'Changes save straight away. Regenerating keeps your day names but replaces exercise changes.')}
            </span>
            <Button variant={editing ? 'secondary' : 'ghost'} size="sm" onClick={editing ? stopEditing : () => setEditing(true)}>
              {editing ? <Check /> : <Pencil />}
              {editing ? 'Done' : 'Edit'}
            </Button>
          </div>
          <ol className="divide-y divide-border">
            {day.exercises.map((ex) => (
              <li key={ex.name} className="flex items-center gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{ex.name}</span>
                    <span className="shrink-0 text-sm tabular-nums">
                      {ex.sets} × {ex.reps}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {ex.muscle_group} · RIR {ex.rir} · Rest {ex.rest}
                  </div>
                  {ex.notes && <p className="mt-1 text-xs text-muted-foreground italic">{ex.notes}</p>}
                </div>
                {/* A day keeps at least one exercise. */}
                {editing && day.exercises.length > 1 && (
                  <Button
                    variant="destructive"
                    size="icon-sm"
                    aria-label={`Remove ${ex.name}`}
                    onClick={async () => {
                      const removed = await removePlanExercise(planId, index, ex.name)
                      if (!removed) return
                      showToast({
                        text: `Removed ${ex.name}`,
                        action: { label: 'Undo', run: () => restorePlanExercise(planId, index, removed.exercise, removed.at) },
                      })
                    }}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            ))}
          </ol>
          {day.finisher && (
            <div className="border-t border-border px-4 py-3">
              <FinisherLine finisher={day.finisher} />
            </div>
          )}
          {editing && !picking && (
            <div className="px-3 pt-1">
              <Button variant="outline" className="w-full" onClick={() => setPicking(true)}>
                <Plus />
                Add exercise
              </Button>
            </div>
          )}
          {editing && picking && (
            <ExercisePicker
              equipment={equipment}
              exclude={names}
              initialMuscle={day.exercises[0]?.muscle_group ?? 'Chest'}
              onPick={add}
              onClose={() => setPicking(false)}
            />
          )}
          {editing && !picking && <FinisherEditor planId={planId} dayIndex={index} finisher={day.finisher} />}
          <div className="p-3">
            <Button className="w-full" nativeButton={false} render={<Link to={`/workout/${index}`} />}>
              Start this session
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
