import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { ActivityIcon } from '@/components/ActivityIcon'
import { NativeSelect } from '@/components/NativeSelect'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { setDayFinisher, setPlanCardio } from '@/db/plans'
import type { CardioActivity, CardioIntensity, CardioPlan, CardioTarget } from '@/db/types'
import { ACTIVITIES, ACTIVITY_ORDER, describeTarget } from '@/lib/cardio'
import { cn } from '@/lib/utils'

const MINUTES = [5, 10, 15, 20, 25, 30, 40, 45, 60, 75, 90]
const INTENSITIES: CardioIntensity[] = ['easy', 'moderate', 'hard']

function IntensityPicker({ value, onChange }: { value: CardioIntensity; onChange: (v: CardioIntensity) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Intensity">
      {INTENSITIES.map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          onClick={() => onChange(i)}
          className={cn('rounded-md py-1.5 text-sm text-muted-foreground capitalize', value === i && 'bg-background text-foreground shadow-sm')}
        >
          {i}
        </button>
      ))}
    </div>
  )
}

// ── The plan's weekly cardio target ──────────────────────────────────────────

export function PlanCardioCard({ planId, cardio }: { planId: number; cardio?: CardioPlan }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<CardioPlan>(cardio ?? { sessions_per_week: 2, minutes: 30, intensity: 'easy' })

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>Cardio</CardTitle>
        <CardDescription>
          {cardio
            ? `${cardio.sessions_per_week} × ${describeTarget(cardio)} a week. Progress is shown on Home.`
            : 'Add a weekly cardio target to go with your plan, e.g. 2 × 30 min easy cycling.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {editing ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className="mb-1 block text-xs text-muted-foreground">Sessions a week</span>
                <NativeSelect value={draft.sessions_per_week} onChange={(e) => setDraft({ ...draft, sessions_per_week: Number(e.target.value) })}>
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}
                </NativeSelect>
              </label>
              <label>
                <span className="mb-1 block text-xs text-muted-foreground">Minutes each</span>
                <NativeSelect value={draft.minutes} onChange={(e) => setDraft({ ...draft, minutes: Number(e.target.value) })}>
                  {MINUTES.map((n) => <option key={n} value={n}>{n} min</option>)}
                </NativeSelect>
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs text-muted-foreground">Activity</span>
              <NativeSelect
                value={draft.activity ?? ''}
                onChange={(e) => {
                  const { activity: _a, ...rest } = draft
                  setDraft(e.target.value ? { ...rest, activity: e.target.value as CardioActivity } : rest)
                }}
              >
                <option value="">Any cardio</option>
                {ACTIVITY_ORDER.map((a) => <option key={a} value={a}>{ACTIVITIES[a].label}</option>)}
              </NativeSelect>
            </label>
            <IntensityPicker value={draft.intensity} onChange={(intensity) => setDraft({ ...draft, intensity })} />
            <div className="flex gap-2">
              <Button
                className="flex-1"
                onClick={async () => {
                  await setPlanCardio(planId, draft)
                  setEditing(false)
                }}
              >
                Save target
              </Button>
              <Button variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setEditing(true)}>
              {cardio ? 'Change target' : <><Plus /> Add a cardio target</>}
            </Button>
            {cardio && (
              <Button variant="ghost" onClick={() => setPlanCardio(planId, undefined)}>
                Remove
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ── A finisher on a plan day ─────────────────────────────────────────────────

export function FinisherLine({ finisher }: { finisher: CardioTarget }) {
  return (
    <span className="flex items-center gap-2 text-sm">
      <ActivityIcon activity={finisher.activity} className="size-4 text-muted-foreground" />
      <span>
        <span className="text-muted-foreground">Finisher: </span>
        {describeTarget(finisher)}
      </span>
    </span>
  )
}

// Shown in a day's Edit mode: add, change or remove its cardio finisher.
export function FinisherEditor({ planId, dayIndex, finisher }: { planId: number; dayIndex: number; finisher?: CardioTarget }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<CardioTarget>(finisher ?? { activity: 'cycle', minutes: 10, intensity: 'easy' })

  if (!open) {
    return (
      <div className="flex items-center gap-2 px-3 pt-2">
        <Button variant="outline" className="flex-1" onClick={() => setOpen(true)}>
          {finisher ? 'Change cardio finisher' : <><Plus /> Add cardio finisher</>}
        </Button>
        {finisher && (
          <Button variant="ghost" size="icon" aria-label="Remove cardio finisher" onClick={() => setDayFinisher(planId, dayIndex, undefined)}>
            <X />
          </Button>
        )}
      </div>
    )
  }
  return (
    <div className="mx-3 mt-2 space-y-2 rounded-lg border border-border p-3">
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Activity</span>
          <NativeSelect value={draft.activity} onChange={(e) => setDraft({ ...draft, activity: e.target.value as CardioActivity })}>
            {ACTIVITY_ORDER.map((a) => <option key={a} value={a}>{ACTIVITIES[a].label}</option>)}
          </NativeSelect>
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Minutes</span>
          <NativeSelect value={draft.minutes} onChange={(e) => setDraft({ ...draft, minutes: Number(e.target.value) })}>
            {MINUTES.map((n) => <option key={n} value={n}>{n} min</option>)}
          </NativeSelect>
        </label>
      </div>
      <IntensityPicker value={draft.intensity} onChange={(intensity) => setDraft({ ...draft, intensity })} />
      <div className="flex gap-2">
        <Button
          className="flex-1"
          onClick={async () => {
            await setDayFinisher(planId, dayIndex, draft)
            setOpen(false)
          }}
        >
          Save finisher
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
