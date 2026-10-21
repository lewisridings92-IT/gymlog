import { Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Equipment, MuscleGroup } from '@/db/types'
import { EXERCISES } from '@/lib/exercises'
import { MUSCLE_GROUPS } from '@/lib/options'
import { cn } from '@/lib/utils'

// Picks an exercise from the library: by muscle group, or by name search across
// all groups. Shows only the user's equipment unless they ask for everything.
export function ExercisePicker({
  equipment, exclude, initialMuscle, onPick, onClose,
}: {
  equipment: Equipment[]
  exclude: string[]
  initialMuscle: MuscleGroup
  onPick: (name: string) => void
  onClose: () => void
}) {
  const [muscle, setMuscle] = useState<MuscleGroup>(initialMuscle)
  const [query, setQuery] = useState('')
  const [allEquipment, setAllEquipment] = useState(false)

  const q = query.trim().toLowerCase()
  const options = EXERCISES.filter((e) =>
    (q ? e.name.toLowerCase().includes(q) : e.muscle_group === muscle)
    && (allEquipment || equipment.includes(e.equipment))
    && !exclude.includes(e.name))

  return (
    <div className="border-t border-border p-3">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-medium">Add an exercise</span>
        <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
          <X />
        </Button>
      </div>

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
    </div>
  )
}
