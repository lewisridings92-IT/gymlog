import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, ChevronUp, Copy, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ExercisePicker } from '@/components/ExercisePicker'
import { NumberField } from '@/components/NumberField'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { getSetting, setSetting } from '@/db/db'
import { getActivePlan, isCustomPlan, saveCustomPlan } from '@/db/plans'
import { getProfile } from '@/db/profile'
import type { Equipment, Goal, PlanDay, PlanExercise } from '@/db/types'
import {
  autoFocus, blankDay, countLabel, blankDraft, type CustomPlanDraft, draftFromPlan, MAX_DAYS, MAX_EXERCISES_PER_DAY, MAX_SETS, move,
  PLAN_DRAFT_KEY, REST_OPTIONS, RIR_OPTIONS, validateDraft,
} from '@/lib/customPlan'
import { estimateDayMinutes, prescribeExercise } from '@/lib/generator/generate'
import { TEMPLATES, templateDays } from '@/lib/templates'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'

// Unsaved work is kept in the settings table so it survives the app being
// closed mid-build. `from` says which plan the draft started from.
interface SavedDraft {
  from: 'scratch' | number
  draft: CustomPlanDraft
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-base placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none'

// Build a plan from scratch (#/plan/build) or edit/customise the active plan
// (#/plan/build?from=active).
export function PlanBuilder() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const fromActive = params.get('from') === 'active'
  const profile = useLiveQuery(getProfile, [])
  const [from, setFrom] = useState<SavedDraft['from']>()
  const [draft, setDraft] = useState<CustomPlanDraft>()
  const [editingCustom, setEditingCustom] = useState(false)
  const [restored, setRestored] = useState(false)
  const [open, setOpen] = useState<number | null>(0)
  // The day whose exercise picker is open, if any.
  const [picking, setPicking] = useState<number | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const loaded = useRef(false)
  // The draft as first loaded (a restored draft counts as changed).
  const pristine = useRef<string>(undefined)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [plan, saved, prof] = await Promise.all([getActivePlan(), getSetting<SavedDraft>(PLAN_DRAFT_KEY), getProfile()])
      if (cancelled) return
      const start: SavedDraft['from'] = fromActive && plan ? plan.id! : 'scratch'
      setFrom(start)
      setEditingCustom(fromActive && isCustomPlan(plan))
      if (saved && saved.from === start) {
        setDraft(saved.draft)
        setRestored(true)
        pristine.current = ''
      } else {
        setDraft(start === 'scratch' ? blankDraft(prof?.frequency ?? 3) : draftFromPlan(plan!))
      }
      loaded.current = true
    })()
    return () => {
      cancelled = true
    }
  }, [fromActive])

  // Keep the draft safe after every change. Opening the page without changing
  // anything leaves no draft behind.
  useEffect(() => {
    if (!loaded.current || !draft || from === undefined) return
    if (pristine.current === undefined) pristine.current = JSON.stringify(draft)
    const changed = JSON.stringify(draft) !== pristine.current
    void setSetting(PLAN_DRAFT_KEY, changed ? ({ from, draft } satisfies SavedDraft) : null)
  }, [draft, from])

  if (!draft || !profile || from === undefined) return null

  const error = validateDraft(draft)
  const goal = profile.goals[0] ?? 'hypertrophy'

  function updateDay(index: number, change: (day: PlanDay) => PlanDay) {
    setDraft((d) => d && { ...d, days: d.days.map((day, i) => (i === index ? change(day) : day)) })
  }

  function moveDay(index: number, by: -1 | 1) {
    setDraft((d) => d && { ...d, days: move(d.days, index, by) })
    setPicking(null)
    if (open === index) setOpen(index + by)
    else if (open === index + by) setOpen(index)
  }

  // Changes that throw work away can be undone from the message they show.
  function withUndo(text: string, change: (d: CustomPlanDraft) => CustomPlanDraft) {
    const before = draft!
    setDraft(change(before))
    showToast({ text, action: { label: 'Undo', run: () => setDraft(before) } })
  }

  function removeDay(index: number) {
    withUndo(`Removed ${draft!.days[index].day_name || `Day ${index + 1}`}`, (d) => ({ ...d, days: d.days.filter((_, i) => i !== index) }))
    setOpen(null)
    setPicking(null)
  }

  // Inserts a copy straight after the day, with a name of its own.
  function duplicateDay(index: number) {
    const days = draft!.days
    const base = days[index].day_name.trim() || `Day ${index + 1}`
    const taken = new Set(days.map((d) => d.day_name.trim().toLowerCase()))
    let name = `${base} copy`
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} copy ${n}`
    const copy: PlanDay = { ...days[index], day_name: name, exercises: days[index].exercises.map((e) => ({ ...e })) }
    setDraft({ ...draft!, days: [...days.slice(0, index + 1), copy, ...days.slice(index + 1)] })
    setOpen(index + 1)
    setPicking(null)
  }

  function applyTemplate(id: string) {
    const template = TEMPLATES.find((t) => t.id === id)
    if (!template) return
    withUndo(`Started from ${template.name}`, (d) => ({ ...d, days: templateDays(template, profile!.equipment, goal) }))
    setOpen(0)
    setPicking(null)
  }

  function addDay() {
    setDraft((d) => d && { ...d, days: [...d.days, blankDay(d.days.length)] })
    setOpen(draft!.days.length)
  }

  async function leave() {
    await setSetting(PLAN_DRAFT_KEY, null)
    navigate((await getActivePlan()) ? '/plan' : '/start', { replace: true })
  }

  async function startOver() {
    const plan = await getActivePlan()
    const fresh = from === 'scratch' || !plan ? blankDraft(profile!.frequency) : draftFromPlan(plan)
    pristine.current = JSON.stringify(fresh)
    setDraft(fresh)
    setRestored(false)
    setShowErrors(false)
    setOpen(0)
  }

  async function save() {
    if (error) return setShowErrors(true)
    setSaving(true)
    try {
      await saveCustomPlan(draft!, from === 'scratch' ? undefined : from)
      await setSetting(PLAN_DRAFT_KEY, null)
      navigate('/plan', { replace: true })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title={editingCustom ? 'Edit your plan' : 'Build your plan'}
        subtitle={
          from === 'scratch'
            ? 'Set up your training days and choose exercises from the library. You set the sets, reps, RIR and rest.'
            : editingCustom
              ? 'Change days, exercises, sets, reps, RIR and rest.'
              : 'Start from your current plan and change anything you like. It is saved as your own plan.'
        }
      />

      {restored && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
          <span className="text-muted-foreground">Your unsaved changes were restored.</span>
          <Button variant="ghost" size="sm" onClick={startOver}>
            Start over
          </Button>
        </div>
      )}

      {from === 'scratch' && (
        <div className="mb-4">
          <span className="mb-1.5 block text-sm font-medium">Start from a template</span>
          <div className="grid grid-cols-3 gap-2">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => applyTemplate(t.id)}
                className="rounded-xl border border-border bg-card px-2 py-2 text-left hover:border-primary"
              >
                <span className="block text-sm font-medium">{t.name}</span>
                <span className="block text-xs text-muted-foreground">{t.description}</span>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">Or fill in the days below yourself. Exercises are matched to your equipment.</p>
        </div>
      )}

      <label className="mb-4 block">
        <span className="mb-1.5 block text-sm font-medium">Plan name</span>
        <input
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder="e.g. Summer strength block"
          className={inputClass}
        />
      </label>

      <div className="space-y-2">
        {draft.days.map((day, i) => (
          <DayEditor
            key={i}
            day={day}
            index={i}
            count={draft.days.length}
            goal={goal}
            equipment={profile.equipment}
            open={open === i}
            picking={picking === i}
            onPicking={(on) => setPicking(on ? i : null)}
            onToggle={() => {
              setOpen(open === i ? null : i)
              setPicking(null)
            }}
            onChange={(change) => updateDay(i, change)}
            onMove={(by) => moveDay(i, by)}
            onRemove={() => removeDay(i)}
            onDuplicate={draft.days.length < MAX_DAYS ? () => duplicateDay(i) : undefined}
          />
        ))}
      </div>

      {draft.days.length < MAX_DAYS && (
        <Button variant="outline" className="mt-2 w-full" onClick={addDay}>
          <Plus />
          Add day
        </Button>
      )}

      {/* Sticky so Save is always in reach, except while picking an exercise,
          where it would cover the list on a phone screen. */}
      <div
        className={cn(
          'mt-6 space-y-2 bg-background/95 py-3 backdrop-blur',
          picking === null && 'sticky bottom-[calc(env(safe-area-inset-bottom)+4.5rem)]',
        )}
      >
        {showErrors && error && <p className="text-center text-sm text-destructive" role="alert">{error}</p>}
        <Button size="lg" className="w-full" disabled={saving} onClick={save}>
          Save plan
        </Button>
        <Button variant="ghost" className="w-full" disabled={saving} onClick={leave}>
          Cancel
        </Button>
      </div>
    </>
  )
}

function DayEditor({
  day, index, count, goal, equipment, open, picking, onPicking, onToggle, onChange, onMove, onRemove, onDuplicate,
}: {
  day: PlanDay
  index: number
  count: number
  goal: Goal
  equipment: Equipment[]
  open: boolean
  picking: boolean
  onPicking: (on: boolean) => void
  onToggle: () => void
  onChange: (change: (day: PlanDay) => PlanDay) => void
  onMove: (by: -1 | 1) => void
  onRemove: () => void
  onDuplicate?: () => void
}) {
  const names = day.exercises.map((e) => e.name)
  const minutes = day.exercises.length ? estimateDayMinutes(day) : 0

  function add(name: string) {
    // New exercises go to the end with the generator's suggested targets.
    const added = prescribeExercise(day, name, goal)
    if (added) onChange((d) => ({ ...d, exercises: [...d.exercises, added] }))
    onPicking(false)
  }

  function updateExercise(at: number, patch: Partial<PlanExercise>) {
    onChange((d) => ({ ...d, exercises: d.exercises.map((e, i) => (i === at ? { ...e, ...patch } : e)) }))
  }

  return (
    <section className="rounded-xl border border-border bg-card">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{day.day_name || `Day ${index + 1}`}</span>
          <span className="block truncate text-sm text-muted-foreground">
            {day.exercises.length
              ? `${day.focus || autoFocus(day.exercises)} · ${countLabel(day.exercises.length, 'exercise')} · ~${minutes} min`
              : 'No exercises yet'}
          </span>
        </span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="border-t border-border">
          <div className="grid grid-cols-2 gap-2 px-4 pt-3">
            <label>
              <span className="mb-1 block text-xs text-muted-foreground">Day name</span>
              <input
                value={day.day_name}
                onChange={(e) => onChange((d) => ({ ...d, day_name: e.target.value }))}
                placeholder={`Day ${index + 1}`}
                className={inputClass}
              />
            </label>
            <label>
              <span className="mb-1 block text-xs text-muted-foreground">Focus (optional)</span>
              <input
                value={day.focus}
                onChange={(e) => onChange((d) => ({ ...d, focus: e.target.value }))}
                placeholder={autoFocus(day.exercises) || 'e.g. Upper body'}
                className={inputClass}
              />
            </label>
          </div>

          <ol className="divide-y divide-border">
            {day.exercises.map((ex, i) => (
              <ExerciseEditor
                key={ex.name}
                exercise={ex}
                first={i === 0}
                last={i === day.exercises.length - 1}
                onChange={(patch) => updateExercise(i, patch)}
                onMove={(by) => onChange((d) => ({ ...d, exercises: move(d.exercises, i, by) }))}
                onRemove={() => {
                  const before = day
                  onChange((d) => ({ ...d, exercises: d.exercises.filter((_, j) => j !== i) }))
                  showToast({ text: `Removed ${ex.name}`, action: { label: 'Undo', run: () => onChange(() => before) } })
                }}
              />
            ))}
          </ol>

          {!picking && day.exercises.length < MAX_EXERCISES_PER_DAY && (
            <div className="px-3 pt-2">
              <Button variant="outline" className="w-full" onClick={() => onPicking(true)}>
                <Plus />
                Add exercise
              </Button>
            </div>
          )}
          {open && picking && (
            <ExercisePicker
              equipment={equipment}
              exclude={names}
              initialMuscle={day.exercises[day.exercises.length - 1]?.muscle_group ?? 'Chest'}
              onPick={add}
              onClose={() => onPicking(false)}
            />
          )}

          <div className="flex items-center gap-1 p-3">
            {/* Icons only, so the row fits on a phone screen. */}
            <Button variant="ghost" size="icon-sm" aria-label="Move day up" disabled={index === 0} onClick={() => onMove(-1)}>
              <ChevronUp />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Move day down" disabled={index === count - 1} onClick={() => onMove(1)}>
              <ChevronDown />
            </Button>
            {onDuplicate && (
              <Button variant="ghost" size="sm" onClick={onDuplicate}>
                <Copy />
                Duplicate
              </Button>
            )}
            <span className="flex-1" />
            {count > 1 && (
              <Button variant="ghost" size="sm" className="text-destructive" onClick={onRemove}>
                <Trash2 />
                Remove day
              </Button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

function ExerciseEditor({
  exercise, first, last, onChange, onMove, onRemove,
}: {
  exercise: PlanExercise
  first: boolean
  last: boolean
  onChange: (patch: Partial<PlanExercise>) => void
  onMove: (by: -1 | 1) => void
  onRemove: () => void
}) {
  const label = exercise.name
  return (
    <li className="px-4 py-3">
      <div className="mb-2 flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{exercise.name}</div>
          <div className="text-xs text-muted-foreground">{exercise.muscle_group}</div>
        </div>
        <Button variant="ghost" size="icon-sm" aria-label={`Move ${label} up`} disabled={first} onClick={() => onMove(-1)}>
          <ChevronUp />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Move ${label} down`} disabled={last} onClick={() => onMove(1)}>
          <ChevronDown />
        </Button>
        <Button variant="ghost" size="icon-sm" className="text-destructive" aria-label={`Remove ${label}`} onClick={onRemove}>
          <Trash2 />
        </Button>
      </div>
      <div className="grid grid-cols-[3.5rem_1fr_1fr_1fr] gap-2">
        <Field label="Sets">
          <NumberField
            value={exercise.sets}
            onChange={(sets) => onChange({ sets: Math.min(sets, MAX_SETS) })}
            aria-label={`${label} sets`}
          />
        </Field>
        <Field label="Reps">
          <input
            value={exercise.reps}
            onChange={(e) => onChange({ reps: e.target.value })}
            placeholder="8-12"
            aria-label={`${label} reps`}
            className={cn(inputClass, 'px-2 text-center')}
          />
        </Field>
        <Field label="RIR">
          <Choice value={exercise.rir} options={RIR_OPTIONS} onChange={(rir) => onChange({ rir })} aria-label={`${label} RIR`} />
        </Field>
        <Field label="Rest">
          <Choice value={exercise.rest} options={REST_OPTIONS} onChange={(rest) => onChange({ rest })} aria-label={`${label} rest`} />
        </Field>
      </div>
    </li>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="mb-1 block text-xs text-muted-foreground" aria-hidden>{label}</span>
      {children}
    </div>
  )
}

// Native select so iPhone shows its own picker. Keeps an existing value that
// isn't in the list (e.g. from a generated plan).
function Choice({
  value, options, onChange, ...aria
}: {
  value: string
  options: string[]
  onChange: (value: string) => void
  'aria-label': string
}) {
  const all = options.includes(value) ? options : [value, ...options]
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(inputClass, 'appearance-none px-2 text-center')}
      {...aria}
    >
      {all.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  )
}
