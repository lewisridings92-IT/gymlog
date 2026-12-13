import { Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import { NativeSelect } from '@/components/NativeSelect'
import { Button } from '@/components/ui/button'
import { addCustomExercise } from '@/db/customExercises'
import type { Equipment, MuscleGroup } from '@/db/types'
import { allExercises } from '@/lib/exercises'
import { EQUIPMENT, MUSCLE_GROUPS } from '@/lib/options'
import { cn } from '@/lib/utils'

// Picks an exercise from the library: by muscle group, or by name search across
// all groups. Shows only the user's equipment unless they ask for everything.
// If it isn't there, the user can add their own exercise to the library.
export function ExercisePicker({
  equipment, exclude, initialMuscle, onPick, onClose, title = 'Add an exercise',
}: {
  equipment: Equipment[]
  exclude: string[]
  initialMuscle: MuscleGroup
  onPick: (name: string) => void
  onClose: () => void
  title?: string
}) {
  const [muscle, setMuscle] = useState<MuscleGroup>(initialMuscle)
  const [query, setQuery] = useState('')
  const [allEquipment, setAllEquipment] = useState(false)
  const [creating, setCreating] = useState(false)

  const q = query.trim().toLowerCase()
  const options = allExercises().filter((e) =>
    (q ? e.name.toLowerCase().includes(q) : e.muscle_group === muscle)
    && (allEquipment || equipment.includes(e.equipment))
    && !exclude.includes(e.name))

  return (
    <div className="border-t border-border p-3">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-medium">{creating ? 'New exercise' : title}</span>
        <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
          <X />
        </Button>
      </div>

      {creating ? (
        <CreateExercise
          initialName={query.trim()}
          initialMuscle={muscle}
          equipment={equipment}
          onCreated={onPick}
          onCancel={() => setCreating(false)}
        />
      ) : (
        <>
          <label className="relative mb-3 block">
            <span className="sr-only">Search exercises</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            {/* 16px text stops iPhone Safari zooming in on focus. */}
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search all exercises"
              className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-9 text-base placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
            />
          </label>

          {!q && (
            <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Muscle group">
              {MUSCLE_GROUPS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={muscle === m}
                  onClick={() => setMuscle(m)}
                  className={cn(
                    'rounded-full border border-border px-3 py-1 text-sm',
                    muscle === m && 'border-primary bg-primary text-primary-foreground',
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          <ul className="max-h-80 overflow-y-auto">
            {options.length === 0 && (
              <li className="px-2 py-2 text-sm text-muted-foreground">
                {allEquipment ? 'No exercises found.' : 'Nothing matches your equipment.'}
              </li>
            )}
            {options.map((ex) => (
              <li key={ex.name}>
                <button
                  type="button"
                  onClick={() => onPick(ex.name)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-muted"
                >
                  <Plus className="size-4 shrink-0 text-muted-foreground" />
                  <span className="flex-1">
                    {ex.name}
                    <span className="block text-xs text-muted-foreground">
                      {q && `${ex.muscle_group} · `}{ex.equipment} · {ex.compound ? 'Compound' : 'Isolation'}
                      {ex.custom && ' · Yours'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <label className="mt-2 flex items-center gap-2 px-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={allEquipment} onChange={(e) => setAllEquipment(e.target.checked)} className="size-4 accent-primary" />
            Include equipment I don't have
          </label>

          <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setCreating(true)}>
            <Plus />
            Can't find it? Create your own
          </Button>
        </>
      )}
    </div>
  )
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-base focus:border-primary focus:outline-none'

// Adds an exercise to the library (kept on this device) and picks it.
function CreateExercise({
  initialName, initialMuscle, equipment, onCreated, onCancel,
}: {
  initialName: string
  initialMuscle: MuscleGroup
  equipment: Equipment[]
  onCreated: (name: string) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initialName)
  const [muscle, setMuscle] = useState<MuscleGroup>(initialMuscle)
  const [kit, setKit] = useState<Equipment>(equipment[0] ?? 'Barbell')
  const [compound, setCompound] = useState(true)
  const [timed, setTimed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      const created = await addCustomExercise({ name, muscle_group: muscle, equipment: kit, compound, ...(timed && { timed }) })
      onCreated(created.name)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add the exercise')
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1 block text-xs text-muted-foreground">Name</span>
        <input
          value={name}
          autoFocus
          maxLength={40}
          onChange={(e) => {
            setName(e.target.value)
            setError(null)
          }}
          placeholder="e.g. Viking Press"
          className={inputClass}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Muscle group</span>
          <NativeSelect value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleGroup)}>
            {MUSCLE_GROUPS.map((m) => <option key={m}>{m}</option>)}
          </NativeSelect>
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Equipment</span>
          <NativeSelect value={kit} onChange={(e) => setKit(e.target.value as Equipment)}>
            {EQUIPMENT.map((m) => <option key={m}>{m}</option>)}
          </NativeSelect>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Type">
        {[true, false].map((c) => (
          <button
            key={String(c)}
            type="button"
            role="radio"
            aria-checked={compound === c}
            onClick={() => setCompound(c)}
            className={cn('rounded-md py-1.5 text-sm text-muted-foreground', compound === c && 'bg-background text-foreground shadow-sm')}
          >
            {c ? 'Compound (multi-joint)' : 'Isolation'}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        <input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} className="size-4 accent-primary" />
        Done for time (e.g. a hold), logged in seconds
      </label>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <div className="flex gap-2">
        <Button className="flex-1" disabled={saving} onClick={save}>
          Add exercise
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Back
        </Button>
      </div>
    </div>
  )
}
